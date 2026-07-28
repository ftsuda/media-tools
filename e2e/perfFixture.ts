import type { Page } from '@playwright/test'
import * as fs from 'fs'
import * as path from 'path'
import { installMediabunny } from './clipAnalysis'

/**
 * Fixtures 1080p para a medição de desempenho (T148).
 *
 * Ficam **fora** do `global-setup`: codificar 900 quadros de 1080p custa
 * minutos, e a suíte padrão não precisa deles. A geração acontece na primeira
 * execução com `PERF_E2E=1` e o arquivo é guardado em `e2e/fixtures/`; as
 * execuções seguintes reaproveitam o que está em disco.
 *
 * O padrão desenhado tem entropia de propósito. Um vídeo de cor sólida
 * comprime a quase nada e decodifica quase de graça — medir a exportação
 * contra ele mediria o próprio nada.
 */

export interface PerfFixtureSpec {
  name: string
  fps: number
  width: number
  height: number
  seconds: number
  bitrate: number
}

export const PERF_1080P30: PerfFixtureSpec = {
  name: 'perf-1080p30.webm',
  fps: 30,
  width: 1920,
  height: 1080,
  seconds: 10,
  bitrate: 6_000_000,
}

export const PERF_1080P60: PerfFixtureSpec = {
  name: 'perf-1080p60.webm',
  fps: 60,
  width: 1920,
  height: 1080,
  seconds: 10,
  bitrate: 6_000_000,
}

/**
 * Garante a fixture em disco e devolve o caminho.
 *
 * A codificação roda na própria página sob teste: WebCodecs exige contexto
 * seguro, e `localhost` já é um. O `mediabunny` chega pela mesma rota que a
 * análise de clipes usa.
 */
export async function ensurePerfFixture(page: Page, spec: PerfFixtureSpec): Promise<string> {
  const filePath = path.join(process.cwd(), 'e2e', 'fixtures', spec.name)
  if (fs.existsSync(filePath)) return filePath

  await installMediabunny(page)

  const base64 = await page.evaluate(async (args) => {
    const MB = await import(/* @vite-ignore */ '/mediabunny.mjs')

    const canvas = document.createElement('canvas')
    canvas.width = args.width
    canvas.height = args.height
    const ctx = canvas.getContext('2d')!

    const target = new MB.BufferTarget()
    const output = new MB.Output({ format: new MB.WebMOutputFormat(), target })
    const source = new MB.CanvasSource(canvas, { codec: 'vp9', bitrate: args.bitrate })
    output.addVideoTrack(source, { frameRate: args.fps })
    await output.start()

    // Grade de células com cor derivada de (quadro, célula): determinística e
    // com detalhe suficiente para o codificador ter trabalho de verdade
    const COLS = 24
    const ROWS = 14
    const cellW = args.width / COLS
    const cellH = args.height / ROWS
    const total = args.fps * args.seconds

    for (let frame = 0; frame < total; frame++) {
      for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < COLS; col++) {
          const seed = (frame * 2654435761 + row * 40503 + col * 12289) >>> 0
          const r = (seed >> 16) & 0xff
          const g = (seed >> 8) & 0xff
          const b = seed & 0xff
          ctx.fillStyle = `rgb(${r},${g},${b})`
          ctx.fillRect(col * cellW, row * cellH, cellW + 1, cellH + 1)
        }
      }
      // Faixa em movimento: dá ao codificador vetores de movimento reais
      const bandX = ((frame / total) * args.width) | 0
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(bandX, 0, 60, args.height)

      await source.add(frame / args.fps, 1 / args.fps)
    }

    await output.finalize()

    const bytes = new Uint8Array(target.buffer!)
    let binary = ''
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    }
    return btoa(binary)
  }, spec)

  fs.writeFileSync(filePath, Buffer.from(base64, 'base64'))
  return filePath
}
