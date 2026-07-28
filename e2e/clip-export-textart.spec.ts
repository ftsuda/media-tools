// FASE 10 — Rede de segurança da exportação de trechos no TextArt
//
// T112 — trecho com overlay de texto: overlay presente e cadência constante
// T113 — trecho com fundo 9:16 borrado: proporção correta e cadência constante
//
// Como no `clip-export.spec.ts`, nasceram com `test.fail()` e a anotação caiu
// quando a FASE 12 trocou a captura em tempo real pela exportação offline.
//
// O T112 tem duas variantes. A estática cobre os defeitos que o plano lhe
// atribuiu — D03, D04 e D05, todos de cadência. A animada só passou a ser
// possível com o T129c: a animação existia no store e em `resolveAnimation`,
// mas não tinha interface para um teste E2E acionar.

import { test, expect, type Page } from '@playwright/test'
import path from 'path'
import { analyzeDownloadedClip, type NormalizedRegion } from './clipAnalysis'
import {
  checkConstantCadence,
  checkNoJoinFreeze,
  checkAllFramesReadable,
  checkDeclaredDuration,
  checkIndexRange,
} from '../src/test/clipQuality'

const CFR_VIDEO = path.join(process.cwd(), 'e2e', 'fixtures', 'cfr-25fps.webm')
const PNG = path.join(process.cwd(), 'e2e', 'fixtures', 'test.png')
const FPS = 25
/** Cadência da saída quando a fonte é uma imagem (ver `ExportControls`). */
const STILL_FPS = 30

/** Centro do quadro, onde o overlay é inserido — longe dos blocos de índice. */
const CENTER: NormalizedRegion = { x: 0.3, y: 0.4, w: 0.4, h: 0.3 }

test.beforeEach(async () => {
  test.setTimeout(180_000)
})

async function uploadToTextArt(page: Page): Promise<void> {
  await page.goto('/textart')
  await page.locator('input[type="file"]').setInputFiles(CFR_VIDEO)
  await expect(page.locator('canvas')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('button', { name: /exportar vídeo/i })).toBeVisible({
    timeout: 10_000,
  })
}

async function markSegment(page: Page, start: number, end: number): Promise<void> {
  const startInput = page.getByRole('textbox', { name: /tempo de início do segmento/i })
  await startInput.fill(String(start))
  await startInput.press('Enter')
  const endInput = page.getByRole('textbox', { name: /tempo de fim do segmento/i })
  await endInput.fill(String(end))
  await endInput.press('Enter')
  await page.getByRole('button', { name: /adicionar segmento/i }).click()
}

/** Texto preto no centro: a fixture nunca tem região escura fora dos blocos. */
async function addBlackTextOverlay(page: Page): Promise<void> {
  await page.getByRole('button', { name: /adicionar texto/i }).click()
  // `addOverlay` não seleciona o overlay recém-criado, e o formulário de edição
  // só é renderizado para o overlay selecionado — é preciso clicar na camada
  // O <ul> tem role implícito `list` (não `listbox`), então o alvo é o item
  await page.locator('ul[aria-label="Lista de overlays"] [role="option"]').first().click()
  await expect(page.getByRole('textbox', { name: /conteúdo do texto/i })).toBeVisible({
    timeout: 5_000,
  })
  await page.getByLabel(/cor do texto/i).fill('#000000')
  const content = page.getByRole('textbox', { name: /conteúdo do texto/i })
  await content.fill('OVERLAY')
  await content.blur()
}

// ---------------------------------------------------------------------------

// D03, D04, D05 — cadência da captura em tempo real do canvas de overlays
test('T112 — trecho com overlay sai com cadência constante e o overlay desenhado', async ({
  page,
}) => {
  await uploadToTextArt(page)
  await addBlackTextOverlay(page)
  await markSegment(page, 1.0, 2.0)

  await page.getByRole('checkbox', { name: /sem áudio/i }).check()
  const downloadPromise = page.waitForEvent('download', { timeout: 60_000 })
  await page.getByRole('button', { name: /exportar vídeo/i }).click()
  const download = await downloadPromise

  const info = await analyzeDownloadedClip(page, download, [CENTER])

  expect(checkAllFramesReadable(info.indices)).toBeNull()
  expect(checkConstantCadence(info.timestamps)).toBeNull()
  expect(checkNoJoinFreeze(info.timestamps, FPS)).toBeNull()
  expect(checkDeclaredDuration(info.duration, 1.0, FPS)).toBeNull()
  expect(checkIndexRange(info.indices, { from: 25, to: 49 })).toBeNull()

  // O overlay preto precisa estar em todos os quadros: sem ele, a região
  // central nunca chega perto de zero (a fixture é clara em toda a área)
  const withoutOverlay = info.regions.filter((r) => (r[0]?.min ?? 255) > 60).length
  expect(withoutOverlay, 'quadros sem o overlay desenhado').toBe(0)
})

// T153 — escolher a resolução de saída no TextArt. O risco não é a escala do
// quadro (o codificador já fazia isso no Frame Extractor), e sim os overlays:
// as coordenadas deles são as do canvas de edição, e sem escalar o desenho o
// texto sairia no tamanho errado e fora do lugar.
test('T153 — trecho exportado em 480p sai redimensionado com o overlay no lugar', async ({
  page,
}) => {
  await uploadToTextArt(page)
  await addBlackTextOverlay(page)
  await markSegment(page, 1.0, 2.0)

  await page.getByRole('checkbox', { name: /sem áudio/i }).check()
  await page
    .getByRole('combobox', { name: /resolução de saída da gravação/i })
    .selectOption('480')

  const downloadPromise = page.waitForEvent('download', { timeout: 60_000 })
  await page.getByRole('button', { name: /exportar vídeo/i }).click()
  const download = await downloadPromise

  const info = await analyzeDownloadedClip(page, download, [CENTER])

  // A fixture é 320×180: 480 de altura mantém a proporção 16:9
  expect(info.height).toBe(480)
  expect(info.width / info.height).toBeCloseTo(16 / 9, 2)
  expect(checkConstantCadence(info.timestamps)).toBeNull()

  // O overlay continua cobrindo a mesma região relativa do quadro — é isso que
  // a escala do compositor garante
  const withoutOverlay = info.regions.filter((r) => (r[0]?.min ?? 255) > 60).length
  expect(withoutOverlay, 'quadros sem o overlay desenhado').toBe(0)
})

// D05 — o blur de 24 px por quadro derruba a taxa da captura em tempo real
test('T113 — trecho com fundo 9:16 sai na proporção certa e com cadência constante', async ({
  page,
}) => {
  await uploadToTextArt(page)
  await page.getByRole('button', { name: /fundo vertical 9:16/i }).click()
  await markSegment(page, 1.0, 2.0)

  await page.getByRole('checkbox', { name: /sem áudio/i }).check()
  const downloadPromise = page.waitForEvent('download', { timeout: 60_000 })
  await page.getByRole('button', { name: /exportar vídeo/i }).click()
  const download = await downloadPromise

  const info = await analyzeDownloadedClip(page, download)

  expect(info.width / info.height).toBeCloseTo(9 / 16, 2)
  expect(checkConstantCadence(info.timestamps)).toBeNull()
  expect(checkNoJoinFreeze(info.timestamps, FPS)).toBeNull()
  expect(checkDeclaredDuration(info.duration, 1.0, FPS)).toBeNull()
})

// T112 (variante animada) — só possível depois do T129c, que deu interface à
// animação. "Aparecer" a partir de 1,5 s: o overlay está ausente na primeira
// metade do trecho e presente na segunda. Como o tempo do overlay é o da FONTE
// (T128), a fronteira cai no meio da saída, independentemente de quanto tempo
// de parede a exportação levou — que é justamente o que a captura em tempo real
// não conseguia garantir.
test('T112b — overlay animado aparece só a partir do instante declarado', async ({ page }) => {
  await uploadToTextArt(page)
  await addBlackTextOverlay(page)

  // Início e fim no mesmo instante: aparição sem transição, para que a leitura
  // de luminância seja binária. Com uma janela de fade, os quadros dentro dela
  // teriam opacidade intermediária e nem escuros nem claros seriam.
  await page.getByRole('combobox', { name: /tipo de animação/i }).selectOption('fadeIn')
  await page.getByRole('spinbutton', { name: /tempo de início/i }).fill('1.5')
  await page.getByRole('spinbutton', { name: /tempo de fim/i }).fill('1.5')

  await markSegment(page, 1.0, 2.0)

  await page.getByRole('checkbox', { name: /sem áudio/i }).check()
  const downloadPromise = page.waitForEvent('download', { timeout: 60_000 })
  await page.getByRole('button', { name: /exportar vídeo/i }).click()
  const download = await downloadPromise

  const info = await analyzeDownloadedClip(page, download, [CENTER])
  expect(checkConstantCadence(info.timestamps)).toBeNull()

  /** `true` quando a região central está escura, isto é, com o overlay. */
  const hasOverlay = info.regions.map((r) => (r[0]?.min ?? 255) <= 60)

  // Fonte 1,0–1,5 s → primeira metade da saída, sem overlay
  const half = Math.floor(hasOverlay.length / 2)
  // Uma folga de um quadro de cada lado da fronteira, onde o fade corre
  const before = hasOverlay.slice(0, half - 1)
  const after = hasOverlay.slice(half + 1)

  expect(before.length).toBeGreaterThan(5)
  expect(after.length).toBeGreaterThan(5)
  expect(before.filter(Boolean), 'overlay apareceu antes do instante declarado').toHaveLength(0)
  expect(after.filter((v) => !v), 'overlay sumiu depois do instante declarado').toHaveLength(0)
})

// T129 — imagem estática. A duração vem só dos instantes declarados: não há
// fonte a decodificar, e o mesmo quadro é escrito `(fim − início) × fps` vezes.
test('T129 — imagem estática com trecho 0→3 s produz vídeo de 3 s', async ({ page }) => {
  await page.goto('/textart')
  await page.locator('input[type="file"]').setInputFiles(PNG)
  await expect(page.locator('canvas')).toBeVisible({ timeout: 15_000 })

  // O editor de trechos aparece para imagem desde o T129a
  await markSegment(page, 0, 3)

  const downloadPromise = page.waitForEvent('download', { timeout: 60_000 })
  await page.getByRole('button', { name: /exportar vídeo/i }).click()
  const download = await downloadPromise

  const info = await analyzeDownloadedClip(page, download)

  expect(checkDeclaredDuration(info.duration, 3.0, STILL_FPS)).toBeNull()
  expect(checkConstantCadence(info.timestamps)).toBeNull()
  expect(info.frameCount).toBe(3 * STILL_FPS)
})
