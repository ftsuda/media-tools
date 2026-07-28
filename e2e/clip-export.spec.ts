// FASE 10 — Rede de segurança da exportação de trechos
//
// T108 — 1 segmento: cadência, duração declarada e quadros-limite exatos
// T109 — 3 segmentos não contíguos: emenda sem quadro congelado
// T110 — segmentos fora de ordem e sobrepostos: saída ordenada, sem duplicação
// T111 — último segmento terminando na duração: exportação encerra sozinha
//
// Nasceram com `test.fail()`, descrevendo o comportamento que a captura em
// tempo real não entregava. A FASE 12 trocou o pipeline por exportação offline
// e a anotação caiu: agora são asserções comuns, e cada uma cobre um defeito
// que passou a ser impossível por construção.

import { test, expect, type Page } from '@playwright/test'
import path from 'path'
import {
  analyzeDownloadedClip,
  analyzeDownloadedClipAudio,
  type ClipInfo,
} from './clipAnalysis'
import {
  checkConstantCadence,
  checkNoJoinFreeze,
  checkNoDuplicateSourceFrames,
  checkAllFramesReadable,
  checkMonotonicIndices,
  checkDeclaredDuration,
  checkIndexRange,
} from '../src/test/clipQuality'
import {
  CFR_FPS as FPS,
  CFR_SECONDS,
  CFR_FIXTURE,
  CFR_AUDIO_FIXTURE,
  CFR_LONG_AUDIO_FIXTURE,
  CFR_FRACTIONAL_FIXTURE,
  CFR_FRACTIONAL_FPS,
  CFR_FRAMES,
  TONE_HZ,
  toneAt,
  distanceToToneBoundary,
  frameCountFor,
  indexRangeFor,
} from '../src/test/cfrFixture'
import { toneTimeline } from '../src/test/toneAnalysis'

const FIXTURES = path.join(process.cwd(), 'e2e', 'fixtures')
const CFR_VIDEO = path.join(FIXTURES, CFR_FIXTURE)
const CFR_AUDIO_VIDEO = path.join(FIXTURES, CFR_AUDIO_FIXTURE)
const CFR_LONG_AUDIO_VIDEO = path.join(FIXTURES, CFR_LONG_AUDIO_FIXTURE)
const CFR_FRACTIONAL_VIDEO = path.join(FIXTURES, CFR_FRACTIONAL_FIXTURE)

test.beforeEach(async () => {
  // Reprodução em tempo real + decodificação do resultado, com vários workers
  test.setTimeout(180_000)
})

async function uploadCfrVideo(page: Page, file = CFR_VIDEO): Promise<void> {
  await page.goto('/frames')
  await page.locator('input[type="file"]').setInputFiles(file)
  await expect(page.getByRole('button', { name: /capturar frame/i })).toBeVisible({
    timeout: 15_000,
  })
}

async function addSegment(page: Page, start: number, end: number): Promise<void> {
  const startInput = page.getByRole('textbox', { name: /tempo de início do segmento/i })
  await startInput.fill(String(start))
  await startInput.press('Enter')
  const endInput = page.getByRole('textbox', { name: /tempo de fim do segmento/i })
  await endInput.fill(String(end))
  await endInput.press('Enter')
  await page.getByRole('button', { name: /adicionar segmento/i }).click()
}

/** Dispara a exportação e devolve a análise do arquivo baixado. */
async function exportAndAnalyze(page: Page): Promise<ClipInfo> {
  // Sem áudio: a sincronia A/V é assunto do T114, com a fixture própria
  await page.getByRole('checkbox', { name: /salvar trecho sem áudio/i }).check()
  const downloadPromise = page.waitForEvent('download', { timeout: 60_000 })
  await page.getByRole('button', { name: /^exportar trecho$/i }).click()
  const download = await downloadPromise
  return analyzeDownloadedClip(page, download)
}

// ---------------------------------------------------------------------------

// D02 (corte impreciso pelo timeupdate), D03 (cadência do captureStream fixo),
// D04 (desenho em rAF) e D07 (contêiner sem duração declarada)
test('T108 — um segmento de 1 s sai com cadência, duração e limites exatos', async ({ page }) => {
  await uploadCfrVideo(page)
  await addSegment(page, 1.0, 2.0)
  const info = await exportAndAnalyze(page)

  expect(checkAllFramesReadable(info.indices)).toBeNull()
  expect(checkConstantCadence(info.timestamps)).toBeNull()
  expect(checkDeclaredDuration(info.duration, 1.0, FPS)).toBeNull()
  expect(checkIndexRange(info.indices, indexRangeFor(1.0, 2.0))).toBeNull()
  expect(info.frameCount).toBe(frameCountFor(1.0, 2.0))
})

// D01 — pause()/resume() na emenda abre buraco de timestamp
test('T109 — três segmentos não contíguos emendam sem quadro congelado', async ({ page }) => {
  await uploadCfrVideo(page)
  await addSegment(page, 0.0, 0.4)
  await addSegment(page, 1.2, 1.6)
  await addSegment(page, 2.8, 3.2)
  const info = await exportAndAnalyze(page)

  expect(checkNoJoinFreeze(info.timestamps, FPS)).toBeNull()
  expect(checkConstantCadence(info.timestamps)).toBeNull()
  expect(checkNoDuplicateSourceFrames(info.indices)).toBeNull()
  expect(checkDeclaredDuration(info.duration, 1.2, FPS)).toBeNull()
  expect(info.frameCount).toBe(
    frameCountFor(0.0, 0.4) + frameCountFor(1.2, 1.6) + frameCountFor(2.8, 3.2),
  )
})

// D10 — segmentos não são ordenados nem têm sobreposição fundida
test('T110 — segmentos fora de ordem e sobrepostos saem ordenados e sem repetir', async ({
  page,
}) => {
  await uploadCfrVideo(page)
  // Marcados de trás para frente, com os dois últimos se sobrepondo
  await addSegment(page, 2.0, 2.4)
  await addSegment(page, 0.4, 0.8)
  await addSegment(page, 0.6, 1.0)
  const info = await exportAndAnalyze(page)

  expect(checkMonotonicIndices(info.indices)).toBeNull()
  expect(checkNoDuplicateSourceFrames(info.indices)).toBeNull()
  // 0.4–1.0 fundidos (15 quadros) mais 2.0–2.4 (10 quadros)
  expect(checkDeclaredDuration(info.duration, 1.0, FPS)).toBeNull()
})

// D02/D09 — trecho no fim do vídeo. O que falhava aqui era o conteúdo: o clipe
// começava com o quadro da posição antiga do vídeo, porque a captura arrancava
// antes de o seek inicial concluir. Sem reprodução, não há seek a esperar.
test('T111 — trecho no fim do vídeo encerra sozinho e traz só os quadros marcados', async ({
  page,
}) => {
  await uploadCfrVideo(page)
  await addSegment(page, 3.5, 4.0)

  await page.getByRole('checkbox', { name: /salvar trecho sem áudio/i }).check()
  const downloadPromise = page.waitForEvent('download', { timeout: 20_000 })
  await page.getByRole('button', { name: /^exportar trecho$/i }).click()
  // A exportação termina por conta própria — não há mais botão de parar
  const download = await downloadPromise
  const info = await analyzeDownloadedClip(page, download)

  expect(checkDeclaredDuration(info.duration, 0.5, FPS)).toBeNull()
  expect(checkIndexRange(info.indices, indexRangeFor(3.5, 4.0))).toBeNull()
})

// D09 — o caso em que a ausência do listener de `ended` realmente mordia: o fim
// marcado passa da duração, `currentTime >= seg.end` nunca se cumpria e nada
// encerrava a gravação. `buildTimeline` limita o trecho à duração da fonte, o
// que resolve D09 e D10 de uma vez.
test('T111b — trecho que passa da duração do vídeo não trava a exportação', async ({ page }) => {
  await uploadCfrVideo(page)
  await addSegment(page, 3.5, 5.0)

  await page.getByRole('checkbox', { name: /salvar trecho sem áudio/i }).check()
  const downloadPromise = page.waitForEvent('download', { timeout: 15_000 })
  await page.getByRole('button', { name: /^exportar trecho$/i }).click()
  const download = await downloadPromise

  const info = await analyzeDownloadedClip(page, download)
  // Limitado à duração real: 3.5 s até o fim do vídeo
  expect(checkDeclaredDuration(info.duration, 0.5, FPS)).toBeNull()
})

// D13 — DEFEITO RELATADO: tela preta nos segundos finais do arquivo exportado.
//
// A fixture tem 4 s de vídeo e 6 s de áudio. `input.computeDuration()` devolve o
// máximo entre as faixas — 6 s — e a linha de tempo ganhava 2 s sem quadro
// nenhum para preencher. O compositor recebia `null` e limpava o canvas; canvas
// limpo é transparente, e o codificador grava transparente como PRETO.
//
// É a condição de qualquer arquivo de câmera ou de gravação de tela, em que o
// áudio quase nunca termina no mesmo instante que a imagem.
test('T149 — áudio mais longo que o vídeo não produz quadros pretos no fim', async ({ page }) => {
  await uploadCfrVideo(page, CFR_LONG_AUDIO_VIDEO)
  // Fim bem depois do último quadro de vídeo: é o que a barra de posição
  // permite marcar, porque ela mostra a duração do contêiner
  await addSegment(page, 0, 6)
  const info = await exportAndAnalyze(page)

  // Todo quadro traz um índice de origem legível — um quadro preto não traz
  expect(checkAllFramesReadable(info.indices)).toBeNull()
  // A saída para no último quadro de vídeo, e não na duração do contêiner
  expect(info.frameCount).toBe(frameCountFor(0, CFR_SECONDS))
  expect(checkDeclaredDuration(info.duration, CFR_SECONDS, FPS)).toBeNull()
  expect(checkMonotonicIndices(info.indices)).toBeNull()
})

// D13, o caso que produzia PRETO e não congelamento: o trecho inteiro cai
// depois do último quadro de vídeo, dentro da cauda que só tem áudio. Aí o
// decodificador não entrega quadro nenhum, o compositor recebia `null` em todos
// os quadros e o clipe saía integralmente preto — com áudio, duração e cadência
// perfeitos, o que o tornava especialmente difícil de diagnosticar.
//
// Com a duração vindo da faixa de vídeo, o trecho é cortado para vazio e a
// exportação recusa explicitamente, em vez de entregar um arquivo preto.
test('T149b — trecho inteiro na cauda só de áudio é recusado, não exportado em preto', async ({
  page,
}) => {
  await uploadCfrVideo(page, CFR_LONG_AUDIO_VIDEO)
  await addSegment(page, 4.5, 5.5)

  await page.getByRole('checkbox', { name: /salvar trecho sem áudio/i }).check()
  await page.getByRole('button', { name: /^exportar trecho$/i }).click()

  await expect(page.getByRole('alert')).toContainText(/nenhum trecho válido/i, {
    timeout: 30_000,
  })
})

// D14 — fps fracionário (29,97, a taxa de praticamente todo vídeo de câmera).
// `1/fps` deixa de ser redondo, o total de quadros do trecho deixa de ser
// inteiro e a grade de timestamps do contêiner deixa de casar com a da fonte.
// A hipótese sob teste é que daí saem os quadros pretos seguidos do último
// quadro repetido.
test('T150 — fonte a 29,97 fps exporta sem quadro preto e sem congelar no fim', async ({
  page,
}) => {
  const duration = CFR_FRAMES / CFR_FRACTIONAL_FPS

  await uploadCfrVideo(page, CFR_FRACTIONAL_VIDEO)
  // Trecho pedido além do fim: é o que a barra permite e o que o relato descreve
  await addSegment(page, 0, Math.ceil(duration))
  const info = await exportAndAnalyze(page)

  // Nenhum quadro preto: a paridade ímpar dos blocos rejeita quadro todo preto
  expect(checkAllFramesReadable(info.indices)).toBeNull()
  expect(checkMonotonicIndices(info.indices)).toBeNull()
  // Nem duplicação nem descarte: exportar a 29,97 uma fonte de 29,97 tem de
  // ser cópia quadro a quadro. Antes saía `0 1 1 3 4 4 6 6 7 9 9 10 ...`
  expect(checkNoDuplicateSourceFrames(info.indices)).toBeNull()
  expect(info.frameCount).toBe(CFR_FRAMES)
  expect(info.indices).toEqual(Array.from({ length: CFR_FRAMES }, (_, i) => i))
})

// D11 — vídeo vem do canvas e áudio de `video.captureStream()`: duas fontes
// independentes, cuja defasagem se acumula. A fixture troca o tom a cada 0,5 s,
// então o tom que soa em cada instante diz de que ponto da fonte o áudio veio.
test('T114 — o áudio do trecho corresponde ao instante da fonte', async ({ page }) => {
  /** Tolerância de sincronia; perto da troca de tom a leitura é ambígua. */
  const TOLERANCE = 0.04
  const SEGMENTS = [
    { start: 0.0, end: 0.4 },
    { start: 1.2, end: 1.6 },
    { start: 2.8, end: 3.2 },
  ]

  /** Instante da fonte que corresponde ao instante `u` do clipe exportado. */
  function sourceTimeFor(u: number): number | null {
    let elapsed = 0
    for (const seg of SEGMENTS) {
      const length = seg.end - seg.start
      if (u < elapsed + length) return seg.start + (u - elapsed)
      elapsed += length
    }
    return null
  }

  /** Distância até a emenda mais próxima, em tempo de saída. */
  function distanceToJoin(u: number): number {
    let elapsed = 0
    let best = Infinity
    for (const seg of SEGMENTS) {
      elapsed += seg.end - seg.start
      best = Math.min(best, Math.abs(u - elapsed))
    }
    return best
  }

  await uploadCfrVideo(page, CFR_AUDIO_VIDEO)
  for (const seg of SEGMENTS) await addSegment(page, seg.start, seg.end)

  // Sem marcar "Sem áudio": é justamente a trilha que se quer medir
  const downloadPromise = page.waitForEvent('download', { timeout: 60_000 })
  await page.getByRole('button', { name: /^exportar trecho$/i }).click()
  const download = await downloadPromise

  const audio = await analyzeDownloadedClipAudio(page, download)
  expect(audio.samples.length, 'clipe exportado sem áudio').toBeGreaterThan(0)

  const timeline = toneTimeline(audio.samples, audio.sampleRate, TONE_HZ)
  expect(timeline.length).toBeGreaterThan(5)

  const mismatches = timeline
    .map((w) => ({ ...w, sourceTime: sourceTimeFor(w.t) }))
    .filter((w) => w.sourceTime !== null)
    // Descarta janelas em cima da troca de tom e das emendas, onde a leitura
    // legitimamente mistura os dois lados
    .filter((w) => distanceToToneBoundary(w.sourceTime!) > TOLERANCE)
    .filter((w) => distanceToJoin(w.t) > TOLERANCE)
    .filter((w) => w.hz !== toneAt(w.sourceTime!))
    .map(
      (w) =>
        `em ${w.t.toFixed(3)} s do clipe soa ${w.hz ?? 'silêncio'} Hz, ` +
        `mas a fonte em ${w.sourceTime!.toFixed(3)} s toca ${toneAt(w.sourceTime!)} Hz`,
    )

  expect(mismatches, `${mismatches.length} janela(s) fora de sincronia`).toEqual([])
})
