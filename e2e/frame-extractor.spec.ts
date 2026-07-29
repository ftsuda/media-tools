// T088 — Frame Extractor: upload vídeo → capturar frame manual → download JPEG
// T089 — Frame Extractor: extração automática (5 frames) → selecionar → download

import { test, expect, type Page, type Download } from '@playwright/test'
import path from 'path'
import * as fs from 'fs'

const VIDEO = path.join(process.cwd(), 'e2e', 'fixtures', 'test.webm')

/**
 * Carrega o clipe baixado de volta no navegador e amostra quadros ao longo
 * da duração: média RGB de cada amostra. Permite validar que a gravação tem
 * duração real, não começa preta e o conteúdo varia (a fixture alterna a cor
 * de fundo a cada 100 ms).
 */
async function analyzeRecording(page: Page, download: Download) {
  const filePath = await download.path()
  const buf = fs.readFileSync(filePath!)
  // Distingue "gravador não produziu dados" de "arquivo corrompido"
  expect(buf.byteLength, 'arquivo de gravação vazio ou quase vazio').toBeGreaterThan(2000)
  const b64 = buf.toString('base64')
  const mime = download.suggestedFilename().endsWith('.mp4') ? 'video/mp4' : 'video/webm'
  return await page.evaluate(async ({ b64, mime }) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
    const blob = new Blob([bytes], { type: mime })
    const url = URL.createObjectURL(blob)
    const video = document.createElement('video')
    video.muted = true
    video.src = url
    await new Promise<void>((res, rej) => {
      video.onloadedmetadata = () => res()
      video.onerror = () => rej(new Error('não foi possível carregar a gravação'))
    })
    // WebM do MediaRecorder não grava duração no cabeçalho — força o cálculo
    if (!isFinite(video.duration)) {
      video.currentTime = 1e10
      await new Promise<void>((res) => {
        const timer = setInterval(() => {
          if (isFinite(video.duration)) {
            clearInterval(timer)
            res()
          }
        }, 50)
      })
    }
    const duration = video.duration
    // Amostra os quadros DURANTE a reprodução (ordem de apresentação):
    // seeks no blob são pouco confiáveis — WebM do MediaRecorder não tem
    // índice de cues e podem resolver sempre para o mesmo keyframe
    const canvas = document.createElement('canvas')
    canvas.width = 64
    canvas.height = 64
    const ctx = canvas.getContext('2d')!
    const samples: { t: number; r: number; g: number; b: number }[] = []
    video.currentTime = 0
    await new Promise<void>((res) => {
      video.onseeked = () => res()
    })
    await new Promise<void>((res, rej) => {
      const sample = () => {
        ctx.drawImage(video, 0, 0, 64, 64)
        const d = ctx.getImageData(0, 0, 64, 64).data
        let r = 0
        let g = 0
        let b = 0
        for (let p = 0; p < d.length; p += 4) {
          r += d[p]
          g += d[p + 1]
          b += d[p + 2]
        }
        const count = d.length / 4
        samples.push({ t: video.currentTime, r: r / count, g: g / count, b: b / count })
      }
      const timer = setInterval(sample, 100)
      video.onended = () => {
        clearInterval(timer)
        res()
      }
      setTimeout(() => {
        clearInterval(timer)
        rej(new Error('reprodução da gravação não terminou em 15s'))
      }, 15_000)
      video.play().catch(rej)
    })
    URL.revokeObjectURL(url)
    return { duration, samples }
  }, { b64, mime })
}

function assertRecordingPlaysContent(info: Awaited<ReturnType<typeof analyzeRecording>>) {
  // Segmento de 1s: a gravação precisa ter duração real, não um quadro só
  expect(info.duration).toBeGreaterThan(0.5)
  expect(info.duration).toBeLessThan(3)
  // Nenhuma amostra preta (fundo da fixture: #336699 ou #993366 → soma ~306)
  for (const s of info.samples) {
    expect(s.r + s.g + s.b).toBeGreaterThan(60)
  }
  // O conteúdo varia ao longo do clipe (fundo alterna a cada 100 ms)
  let maxDist = 0
  for (const a of info.samples) {
    for (const b of info.samples) {
      const dist = Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b)
      if (dist > maxDist) maxDist = dist
    }
  }
  expect(maxDist).toBeGreaterThan(40)
}

async function uploadVideo(page: Page) {
  await page.goto('/frames')
  const fileInput = page.locator('input[type="file"]')
  await fileInput.setInputFiles(VIDEO)
  // Wait for video player controls to appear (indicates media loaded)
  await expect(page.getByRole('button', { name: /capturar frame/i })).toBeVisible({ timeout: 15_000 })
}

// T088
test('T088 — upload vídeo → capturar frame manual → download', async ({ page }) => {
  await uploadVideo(page)

  // Wait for at least HAVE_CURRENT_DATA so drawImage has content
  await page.waitForFunction(() => {
    const v = document.querySelector('video')
    return v !== null && v.readyState >= 2
  }, { timeout: 10_000 }).catch(() => { /* proceed anyway — static frame acceptable */ })

  // Capture a frame
  await page.getByRole('button', { name: /capturar frame/i }).click()

  // Frame should appear in the grid
  const frameList = page.getByRole('list', { name: /frames capturados/i })
  await expect(frameList).toBeVisible({ timeout: 8_000 })
  // `^` para não casar com o "Remover frame em ..." da mesma miniatura (T166)
  const firstFrame = page.getByRole('button', { name: /^frame em/i }).first()
  await expect(firstFrame).toBeVisible({ timeout: 5_000 })

  // Select the frame
  await firstFrame.click()

  // Download button must appear and trigger a download
  const downloadBtn = page.getByRole('button', { name: /baixar frame/i })
  await expect(downloadBtn).toBeVisible({ timeout: 3_000 })

  const downloadPromise = page.waitForEvent('download')
  await downloadBtn.click()
  const download = await downloadPromise

  expect(download.suggestedFilename()).toMatch(/\.(jpe?g|png)$/i)
})

// T089
test('T089 — extração automática (3 frames) → grid com 3 itens', async ({ page }) => {
  await uploadVideo(page)

  // Wait for video to be at least minimally loaded
  await page.waitForFunction(() => {
    const v = document.querySelector('video')
    return v !== null && v.readyState >= 2
  }, { timeout: 10_000 }).catch(() => { /* proceed anyway */ })

  // Set frame count to 3 (minimum, most reliable for short video)
  const countInput = page.getByRole('spinbutton', { name: /número de frames/i })
  await countInput.fill('3')

  // Click extract
  await page.getByRole('button', { name: /extrair frames/i }).click()

  // Wait for 3 frame buttons to appear (each frame is a button with "Frame em XX:XX.XXX").
  // A âncora `^` importa: cada miniatura tem também um "Remover frame em ..." (T166)
  await expect(page.getByRole('button', { name: /^frame em/i })).toHaveCount(3, { timeout: 30_000 })

  // Verify list is visible
  await expect(page.getByRole('list', { name: /frames capturados/i })).toBeVisible()
})

// T165 — a extração automática passa a cobrir só os trechos marcados
test('T165 — com trecho marcado, os frames extraídos saem só de dentro dele', async ({ page }) => {
  await uploadVideo(page)
  await page.waitForFunction(() => {
    const v = document.querySelector('video')
    return v !== null && v.readyState >= 2
  }, { timeout: 10_000 }).catch(() => { /* segue mesmo assim */ })

  // Marca 0 → 0,5 s numa fixture de 2 s: três quartos do vídeo ficam de fora
  const startInput = page.getByRole('textbox', { name: /tempo de início do segmento/i })
  await startInput.fill('0')
  await startInput.press('Enter')
  const endInput = page.getByRole('textbox', { name: /tempo de fim do segmento/i })
  await endInput.fill('0.5')
  await endInput.press('Enter')
  await page.getByRole('button', { name: /adicionar segmento/i }).click()

  await expect(page.getByRole('status').filter({ hasText: /só dos 1 trecho/i })).toBeVisible()

  await page.getByRole('spinbutton', { name: /número de frames/i }).fill('3')
  await page.getByRole('button', { name: /extrair frames/i }).click()
  await expect(page.getByRole('button', { name: /^frame em/i })).toHaveCount(3, { timeout: 30_000 })

  // Nenhum instante capturado passa do fim do trecho
  const labels = await page.getByRole('button', { name: /^frame em/i }).evaluateAll((nodes) =>
    nodes.map((n) => n.getAttribute('aria-label') ?? ''),
  )
  expect(labels).toHaveLength(3)
  for (const label of labels) {
    const time = label.replace(/^Frame em /i, '')
    expect(time <= '00:00.500', `capturou ${time}, fora do trecho`).toBe(true)
  }
})

// T166 — excluir um frame da lista pelo X da miniatura
test('T166 — o X da miniatura remove o frame capturado', async ({ page }) => {
  await uploadVideo(page)

  await page.getByRole('button', { name: /capturar frame/i }).click()
  await expect(page.getByRole('button', { name: /^frame em/i })).toHaveCount(1, { timeout: 15_000 })

  await page.getByRole('button', { name: /^remover frame em/i }).first().click()

  await expect(page.getByRole('button', { name: /^frame em/i })).toHaveCount(0)
})

// T151 — Pré-escuta do trecho marcado: o botão da própria linha toca do início
// ao fim e para sozinho. É o único ponto em que a parada depende do relógio de
// reprodução de verdade (rVFC); no jsdom ela é simulada.
test('T151 — reproduzir o trecho marcado toca do início ao fim e para sozinho', async ({ page }) => {
  await uploadVideo(page)

  // Trecho longo de propósito: a asserção de "tocando" precisa caber na janela
  // de reprodução mesmo com quatro workers disputando a CPU
  const startInput = page.getByRole('textbox', { name: /tempo de início do segmento/i })
  await startInput.fill('0.2')
  await startInput.press('Enter')
  const endInput = page.getByRole('textbox', { name: /tempo de fim do segmento/i })
  await endInput.fill('1.7')
  await endInput.press('Enter')
  await page.getByRole('button', { name: /adicionar segmento/i }).click()

  await expect(page.getByText('(Duração: 00:01.500)')).toBeVisible()

  await page.getByRole('button', { name: /reproduzir segmento 1/i }).click()
  // Enquanto toca, o mesmo botão oferece parar
  await expect(page.getByRole('button', { name: /parar segmento 1/i })).toBeVisible()

  // Para sozinho no fim do trecho, sem chegar ao fim do vídeo (2 s)
  await expect(page.getByRole('button', { name: /reproduzir segmento 1/i })).toBeVisible({
    timeout: 15_000,
  })
  const state = await page.evaluate(() => {
    const v = document.querySelector('video')!
    return { paused: v.paused, time: v.currentTime }
  })
  expect(state.paused).toBe(true)
  expect(state.time).toBeGreaterThanOrEqual(0.2)
  expect(state.time).toBeLessThan(1.95)
})

// T096 — Trechos de vídeo: marcar segmento → exportar → download do clipe
test('T096 — marcar trecho do vídeo → exportar → download do clipe', async ({ page }) => {
  await uploadVideo(page)

  // Marcar segmento 0s → 1s (fixture tem 2s)
  const startInput = page.getByRole('textbox', { name: /tempo de início do segmento/i })
  await startInput.fill('0')
  await startInput.press('Enter')
  const endInput = page.getByRole('textbox', { name: /tempo de fim do segmento/i })
  await endInput.fill('1')
  await endInput.press('Enter')
  await page.getByRole('button', { name: /adicionar segmento/i }).click()

  // Sem áudio para não depender de trilha de áudio no vídeo curto de teste
  await page.getByRole('checkbox', { name: /salvar trecho sem áudio/i }).check()

  // Exportar — decodifica o trecho marcado e baixa o arquivo
  const downloadPromise = page.waitForEvent('download', { timeout: 30_000 })
  await page.getByRole('button', { name: /^exportar trecho$/i }).click()
  const download = await downloadPromise

  expect(download.suggestedFilename()).toMatch(/-trecho\.(webm|mp4)$/i)

  // O arquivo precisa conter o trecho de verdade (duração ~1s, sem tela
  // preta, com o conteúdo variando) — não apenas o quadro inicial
  const info = await analyzeRecording(page, download)
  assertRecordingPlaysContent(info)
})

// T101 — Regressão: exportar com o vídeo JÁ EM REPRODUÇÃO além do fim do
// segmento. Na gravação em tempo real isso produzia tela preta no início ou só
// o quadro inicial; com a exportação offline a reprodução não participa, e o
// teste passa a garantir justamente essa independência.
test('T101 — exportar trecho com o vídeo tocando fora do segmento', async ({ page }) => {
  await uploadVideo(page)

  const startInput = page.getByRole('textbox', { name: /tempo de início do segmento/i })
  await startInput.fill('0')
  await startInput.press('Enter')
  const endInput = page.getByRole('textbox', { name: /tempo de fim do segmento/i })
  await endInput.fill('1')
  await endInput.press('Enter')
  await page.getByRole('button', { name: /adicionar segmento/i }).click()

  await page.getByRole('checkbox', { name: /salvar trecho sem áudio/i }).check()

  // Coloca o vídeo TOCANDO já depois do fim do segmento (t≈1.3s)
  await page.evaluate(() => {
    const v = document.querySelector('video')!
    v.currentTime = 1.3
    return v.play()
  })
  await page.waitForFunction(() => {
    const v = document.querySelector('video')!
    return !v.paused && v.currentTime > 1.3
  }, { timeout: 5_000 })

  const downloadPromise = page.waitForEvent('download', { timeout: 30_000 })
  await page.getByRole('button', { name: /^exportar trecho$/i }).click()
  const download = await downloadPromise

  const info = await analyzeRecording(page, download)
  assertRecordingPlaysContent(info)
})

// T097 — Exportar trecho como GIF animado
test('T097 — marcar trecho → exportar GIF → download', async ({ page }) => {
  await uploadVideo(page)

  const startInput = page.getByRole('textbox', { name: /tempo de início do segmento/i })
  await startInput.fill('0')
  await startInput.press('Enter')
  const endInput = page.getByRole('textbox', { name: /tempo de fim do segmento/i })
  await endInput.fill('0.5')
  await endInput.press('Enter')
  await page.getByRole('button', { name: /adicionar segmento/i }).click()

  const downloadPromise = page.waitForEvent('download', { timeout: 30_000 })
  await page.getByRole('button', { name: /exportar trecho como gif/i }).click()
  const download = await downloadPromise

  expect(download.suggestedFilename()).toMatch(/-trecho\.gif$/i)
})

// T098 — Baixar frames em lote como ZIP
test('T098 — capturar frames → baixar ZIP', async ({ page }) => {
  await uploadVideo(page)

  await page.waitForFunction(() => {
    const v = document.querySelector('video')
    return v !== null && v.readyState >= 2
  }, { timeout: 10_000 }).catch(() => {})

  // Captura dois frames em instantes diferentes
  await page.getByRole('button', { name: /capturar frame/i }).click()
  await page.getByRole('button', { name: /próximo frame/i }).click().catch(() => {})
  await page.getByRole('button', { name: /capturar frame/i }).click()

  const zipBtn = page.getByRole('button', { name: /baixar frames em zip/i })
  await expect(zipBtn).toBeVisible({ timeout: 5_000 })

  const downloadPromise = page.waitForEvent('download', { timeout: 15_000 })
  await zipBtn.click()
  const download = await downloadPromise

  expect(download.suggestedFilename()).toBe('frames.zip')
})

// T099 — Enviar metadados dos trechos para o TextArt (mesmo vídeo)
test('T099 — marcar trecho → Usar no TextArt → segmento aparece no TextArt', async ({ page }) => {
  await uploadVideo(page)

  const startInput = page.getByRole('textbox', { name: /tempo de início do segmento/i })
  await startInput.fill('0')
  await startInput.press('Enter')
  const endInput = page.getByRole('textbox', { name: /tempo de fim do segmento/i })
  await endInput.fill('1')
  await endInput.press('Enter')
  await page.getByRole('button', { name: /adicionar segmento/i }).click()

  await page.getByRole('button', { name: /enviar trechos para o textart/i }).click()

  // Deve navegar para o TextArt com o mesmo vídeo e o trecho pré-marcado
  await expect(page).toHaveURL(/\/textart/)
  await expect(page.locator('canvas')).toBeVisible({ timeout: 15_000 })
  // Chromium não expõe nome acessível em role="mark" — localiza por role puro + texto do trecho
  await expect(page.locator('[role="mark"]')).toHaveCount(1, { timeout: 10_000 })
  await expect(page.getByText('00:00.000 → 00:01.000')).toBeVisible()
})

// T102 — Exportar COM áudio (vídeo com trilha de áudio, "Sem áudio" desmarcado)
test('T102 — exportar trecho com áudio traz o conteúdo do segmento', async ({ page }) => {
  await page.goto('/frames')
  await page.locator('input[type="file"]').setInputFiles(
    path.join(process.cwd(), 'e2e', 'fixtures', 'test-audio.webm'),
  )
  await expect(page.getByRole('button', { name: /capturar frame/i })).toBeVisible({ timeout: 15_000 })

  const startInput = page.getByRole('textbox', { name: /tempo de início do segmento/i })
  await startInput.fill('0')
  await startInput.press('Enter')
  const endInput = page.getByRole('textbox', { name: /tempo de fim do segmento/i })
  await endInput.fill('1')
  await endInput.press('Enter')
  await page.getByRole('button', { name: /adicionar segmento/i }).click()

  // "Sem áudio" fica DESMARCADO — a faixa de áudio entra na saída

  const downloadPromise = page.waitForEvent('download', { timeout: 30_000 })
  await page.getByRole('button', { name: /^exportar trecho$/i }).click()
  const download = await downloadPromise

  const info = await analyzeRecording(page, download)
  assertRecordingPlaysContent(info)
})

// T103 — Formato MP4. O contêiner agora é escrito direto pelo codificador: não
// há mais gravação em MKV seguida de conversão no navegador (T131).
test('T103 — exportar trecho em MP4 baixa arquivo válido, sem conversão', async ({ page }) => {
  await uploadVideo(page)

  const startInput = page.getByRole('textbox', { name: /tempo de início do segmento/i })
  await startInput.fill('0')
  await startInput.press('Enter')
  const endInput = page.getByRole('textbox', { name: /tempo de fim do segmento/i })
  await endInput.fill('1')
  await endInput.press('Enter')
  await page.getByRole('button', { name: /adicionar segmento/i }).click()

  await page.getByRole('checkbox', { name: /salvar trecho sem áudio/i }).check()
  await page.getByRole('combobox', { name: /formato de saída do trecho/i }).selectOption('mp4')

  const downloadPromise = page.waitForEvent('download', { timeout: 30_000 })
  await page.getByRole('button', { name: /^exportar trecho$/i }).click()
  const download = await downloadPromise

  expect(download.suggestedFilename()).toBe('test-trecho.mp4')

  // O MP4 precisa reproduzir o trecho de verdade
  const info = await analyzeRecording(page, download)
  assertRecordingPlaysContent(info)
})

// T100 — Resolução de saída maior que a do vídeo (ampliação no canvas de saída)
test('T100 — exportar trecho com saída 720p gera download', async ({ page }) => {
  await uploadVideo(page)

  const startInput = page.getByRole('textbox', { name: /tempo de início do segmento/i })
  await startInput.fill('0')
  await startInput.press('Enter')
  const endInput = page.getByRole('textbox', { name: /tempo de fim do segmento/i })
  await endInput.fill('1')
  await endInput.press('Enter')
  await page.getByRole('button', { name: /adicionar segmento/i }).click()

  await page.getByRole('combobox', { name: /resolução de saída do trecho/i }).selectOption('720')
  await page.getByRole('checkbox', { name: /salvar trecho sem áudio/i }).check()

  const downloadPromise = page.waitForEvent('download', { timeout: 30_000 })
  await page.getByRole('button', { name: /^exportar trecho$/i }).click()
  const download = await downloadPromise

  expect(download.suggestedFilename()).toMatch(/-trecho\.(webm|mp4)$/i)

  // A ampliação também precisa trazer o trecho de verdade
  const info = await analyzeRecording(page, download)
  assertRecordingPlaysContent(info)
})
