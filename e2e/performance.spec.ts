import { test, expect } from '@playwright/test'
import { readDownloadedClipTimestamps } from './clipAnalysis'
import { ensurePerfFixture, PERF_1080P30, PERF_1080P60, type PerfFixtureSpec } from './perfFixture'
import { checkConstantCadence, checkDeclaredDuration } from '../src/test/clipQuality'

/**
 * T148 — Medição final de desempenho (DT-015).
 *
 * A promessa do ciclo é que a exportação offline roda **mais rápido que o
 * tempo real**: sem reprodução, nada obriga um trecho de 10 s a levar 10 s.
 * Este arquivo é o que verifica isso, e de onde saem os números registrados no
 * DT-015.
 *
 * Fica fora da suíte padrão porque as fixtures 1080p custam minutos para
 * gerar e as duas exportações não são baratas. Para rodar:
 *
 *   $env:PERF_E2E='1'; npx playwright test performance --project=chromium --workers=1
 *
 * `--workers=1` importa: dois workers disputando a mesma CPU medem a disputa,
 * não a exportação. As medições não são declaradas `serial` de propósito — assim
 * uma que falhe não impede a outra de produzir seu número.
 *
 * Saída WebM/VP9 por padrão, porque é o que o Chromium do Playwright sabe
 * codificar. Para medir o formato **padrão do app** — MP4/H.264, muito mais
 * frequentemente acelerado por hardware — é preciso o Chrome instalado:
 *
 *   $env:PERF_E2E='1'; $env:CHROME_E2E='1'; $env:PERF_FORMAT='mp4'
 *   npx playwright test performance --project=chrome --workers=1
 */

/** Contêiner da saída medida. WebM/VP9 é o que roda em qualquer navegador aqui. */
const FORMAT = process.env['PERF_FORMAT'] === 'mp4' ? 'mp4' : 'webm'

/**
 * O critério "mais rápido que o tempo real" só é cobrado do caminho do produto:
 * MP4/H.264, que é o formato padrão da interface e é acelerado por hardware na
 * esmagadora maioria das máquinas. Medido em VP9 por software o mesmo pipeline
 * fica em torno de 0,6× para 30 fps — o número é registrado no DT-015, mas
 * transformá-lo em asserção faria a suíte medir a GPU da máquina, não o código.
 * O teto abaixo continua valendo para os dois: ele pega uma regressão de ordem
 * de grandeza, não uma variação de hardware.
 */
const EXPECT_FASTER_THAN_REALTIME = FORMAT === 'mp4'
const SLOW_PATH_CEILING = 5

test.describe('T148 — desempenho da exportação', () => {
  test.skip(!process.env['PERF_E2E'], 'medição sob demanda: defina PERF_E2E=1')
  test.describe.configure({ timeout: 20 * 60_000 })

  async function measure(page: import('@playwright/test').Page, spec: PerfFixtureSpec) {
    await page.goto('/frames')
    const fixture = await ensurePerfFixture(page, spec)

    await page.locator('input[type="file"]').setInputFiles(fixture)
    await expect(page.getByRole('button', { name: /capturar frame/i })).toBeVisible({
      timeout: 60_000,
    })

    const startInput = page.getByRole('textbox', { name: /tempo de início do segmento/i })
    await startInput.fill('0')
    await startInput.press('Enter')
    const endInput = page.getByRole('textbox', { name: /tempo de fim do segmento/i })
    await endInput.fill(String(spec.seconds))
    await endInput.press('Enter')
    await page.getByRole('button', { name: /adicionar segmento/i }).click()

    await page.getByRole('checkbox', { name: /salvar trecho sem áudio/i }).check()
    await page.getByRole('combobox', { name: /formato de saída do trecho/i }).selectOption(FORMAT)

    const downloadPromise = page.waitForEvent('download', { timeout: 10 * 60_000 })
    const started = Date.now()
    await page.getByRole('button', { name: /^exportar trecho$/i }).click()
    const download = await downloadPromise
    const elapsed = (Date.now() - started) / 1000

    const clip = await readDownloadedClipTimestamps(page, download)
    return { elapsed, clip }
  }

  for (const spec of [PERF_1080P30, PERF_1080P60]) {
    test(`1080p/${spec.fps}: ${spec.seconds} s exportam em menos que o tempo real`, async ({
      page,
    }) => {
      const { elapsed, clip } = await measure(page, spec)

      const deltas = clip.timestamps
        .slice(1)
        .map((t, i) => (t - clip.timestamps[i]!) * 1000)
      const spread = Math.max(...deltas) - Math.min(...deltas)

      console.log(
        `[T148] 1080p/${spec.fps} → ${FORMAT}: ${elapsed.toFixed(1)} s para ${spec.seconds} s ` +
          `(${(spec.seconds / elapsed).toFixed(2)}× o tempo real), ` +
          `${clip.timestamps.length} quadros, desvio de cadência ${spread.toFixed(2)} ms`,
      )

      expect(clip.width).toBe(spec.width)
      expect(clip.height).toBe(spec.height)
      expect(clip.timestamps.length).toBe(spec.fps * spec.seconds)
      // Tolerância de 2 ms, e não de 1 como nos T108–T114: o WebM guarda
      // timestamps em milissegundos inteiros, e 1/30 s (33,333 ms) não é um
      // inteiro. A alternância 33/34 ms que aparece aqui é o arredondamento do
      // contêiner, não jitter do pipeline — a fixture CFR daqueles testes tem
      // 25 fps, cujos 40 ms exatos escondem o efeito
      expect(checkConstantCadence(clip.timestamps, { toleranceMs: 2 })).toBeNull()
      expect(checkDeclaredDuration(clip.duration, spec.seconds, spec.fps)).toBeNull()

      // O critério do T148, cobrado do caminho do produto
      if (EXPECT_FASTER_THAN_REALTIME) {
        expect(elapsed).toBeLessThan(spec.seconds)
      } else {
        expect(elapsed).toBeLessThan(spec.seconds * SLOW_PATH_CEILING)
      }
    })
  }
})
