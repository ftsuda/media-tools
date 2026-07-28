import { expect, type Page, type Download } from '@playwright/test'
import * as fs from 'fs'

/**
 * Carrega o clipe baixado de volta no navegador e amostra quadros DURANTE a
 * reprodução (ordem de apresentação): seeks no blob são pouco confiáveis e
 * podem resolver sempre para o mesmo keyframe. Permite validar que o clipe tem
 * duração real, não começa preto e o conteúdo varia (a fixture alterna a cor de
 * fundo a cada 100 ms).
 *
 * O período de amostragem é 37 ms de propósito: com 100 ms ele bate certo com a
 * alternância da fixture e todas as amostras caem na mesma fase, fazendo o
 * clipe parecer estático. Isso só apareceu na FASE 12 — enquanto a gravação era
 * em tempo real, o próprio jitter dela desalinhava as amostras e escondia o
 * problema. Com a exportação offline a cadência é exata, e o alias vira certeza.
 */
const SAMPLE_PERIOD_MS = 37
export async function analyzeRecording(page: Page, download: Download) {
  const filePath = await download.path()
  const buf = fs.readFileSync(filePath!)
  // Distingue "gravador não produziu dados" de "arquivo corrompido"
  expect(buf.byteLength, 'arquivo de gravação vazio ou quase vazio').toBeGreaterThan(2000)
  const b64 = buf.toString('base64')
  const name = download.suggestedFilename()
  const mime = name.endsWith('.mp4')
    ? 'video/mp4'
    : name.endsWith('.mkv')
      ? 'video/x-matroska'
      : 'video/webm'
  return await page.evaluate(async ({ b64, mime, period }) => {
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
    // Contêiner sem duração no cabeçalho (D07) — força o cálculo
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
      const timer = setInterval(sample, period)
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
  }, { b64, mime, period: SAMPLE_PERIOD_MS })
}

/** Asserções para um trecho de ~1s da fixture animada. */
export function assertRecordingPlaysContent(
  info: Awaited<ReturnType<typeof analyzeRecording>>,
  { minDuration = 0.5, maxDuration = 3 } = {},
) {
  // A gravação precisa ter duração real, não um quadro só
  expect(info.duration).toBeGreaterThan(minDuration)
  expect(info.duration).toBeLessThan(maxDuration)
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
