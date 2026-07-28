import type { Page, Download } from '@playwright/test'
import * as fs from 'fs'
import * as path from 'path'
import {
  NORMALIZED_SAMPLES,
  decodeFrameIndex,
  FRAME_INDEX_BLOCKS,
} from '../src/test/frameIndex'

/**
 * Análise de um clipe exportado (T106).
 *
 * Diferente de `recordingAnalysis.ts`, que amostra a reprodução em tempo real,
 * aqui o arquivo é **demuxado e decodificado** com `mediabunny`, o que dá
 * acesso ao timestamp exato de cada quadro e ao índice de origem gravado nos
 * blocos binários da fixture (ver `src/test/frameIndex.ts` e DT-022).
 *
 * A decodificação roda dentro da página porque exige WebCodecs, que o Node não
 * tem. A página faz só o trabalho mecânico — decodificar e medir luminância; a
 * interpretação (índice, paridade) fica no Node, em código coberto por Vitest.
 */

/** Luminância de uma região amostrada, por quadro. */
export interface RegionSample {
  min: number
  avg: number
  max: number
}

export interface ClipInfo {
  /** Duração declarada no contêiner. `Infinity`/`NaN` quando ausente (D07). */
  duration: number
  width: number
  height: number
  frameCount: number
  /** Timestamp de apresentação de cada quadro, em segundos. */
  timestamps: number[]
  /** Índice do quadro da fonte que originou cada quadro da saída. */
  indices: (number | null)[]
  hasAudio: boolean
  /**
   * Luminância das regiões extras pedidas em `analyzeClipBuffer`, por quadro:
   * `regions[q][r]` é a região `r` no quadro `q`. Usado para verificar que um
   * overlay foi mesmo desenhado sobre o vídeo.
   */
  regions: RegionSample[][]
}

/** Região normalizada (frações do quadro) a amostrar além dos blocos de índice. */
export interface NormalizedRegion {
  x: number
  y: number
  w: number
  h: number
}

const MEDIABUNNY_BUNDLE = path.join(
  process.cwd(),
  'node_modules',
  'mediabunny',
  'dist',
  'bundles',
  'mediabunny.min.mjs',
)

/** Páginas que já têm a rota do módulo registrada. */
const prepared = new WeakSet<Page>()

/**
 * Serve o `mediabunny` como módulo para a página sob teste. A rota casa só com
 * o caminho do módulo, então as requisições da aplicação seguem intactas.
 */
export async function installMediabunny(page: Page): Promise<void> {
  if (prepared.has(page)) return
  const bundle = fs.readFileSync(MEDIABUNNY_BUNDLE, 'utf8')
  await page.route('**/mediabunny.mjs', (route) =>
    route.fulfill({ status: 200, contentType: 'text/javascript', body: bundle }),
  )
  prepared.add(page)
}

function mimeForName(name: string): string {
  if (name.endsWith('.mp4')) return 'video/mp4'
  if (name.endsWith('.mkv')) return 'video/x-matroska'
  return 'video/webm'
}

/**
 * Decodifica o clipe e devolve timestamps, dimensões e o índice de origem de
 * cada quadro. `page` precisa estar em uma origem http — a rota do módulo é
 * resolvida contra ela.
 */
export async function analyzeClipBuffer(
  page: Page,
  buffer: Buffer,
  mime: string,
  extraRegions: NormalizedRegion[] = [],
): Promise<ClipInfo> {
  await installMediabunny(page)

  const raw = await page.evaluate(
    async ({ b64, mime, samples, blocks, extra }) => {
      const MB = await import(/* @vite-ignore */ '/mediabunny.mjs')

      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
      const blob = new Blob([bytes], { type: mime })
      const input = new MB.Input({ source: new MB.BlobSource(blob), formats: MB.ALL_FORMATS })

      const videoTrack = await input.getPrimaryVideoTrack()
      if (!videoTrack) throw new Error('clipe sem faixa de vídeo')
      const audioTrack = await input.getPrimaryAudioTrack()

      const duration = await input.computeDuration()
      const width = videoTrack.displayWidth
      const height = videoTrack.displayHeight

      // Geometria vem pronta do Node; aqui só se converte para pixels
      const toPixels = (r: { x: number; y: number; w: number; h: number }) => ({
        x: Math.round(r.x * width),
        y: Math.round(r.y * height),
        w: Math.max(1, Math.round(r.w * width)),
        h: Math.max(1, Math.round(r.h * height)),
      })
      const rects = samples.map(toPixels)
      const extraRects = extra.map(toPixels)

      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!

      const measure = (r: { x: number; y: number; w: number; h: number }) => {
        const data = ctx.getImageData(r.x, r.y, r.w, r.h).data
        let total = 0
        let min = Infinity
        let max = -Infinity
        for (let p = 0; p < data.length; p += 4) {
          const l = 0.2126 * data[p]! + 0.7152 * data[p + 1]! + 0.0722 * data[p + 2]!
          total += l
          if (l < min) min = l
          if (l > max) max = l
        }
        const count = data.length / 4
        return { min, avg: total / count, max }
      }

      const timestamps: number[] = []
      const luminances: number[][] = []
      const regions: { min: number; avg: number; max: number }[][] = []

      const sink = new MB.VideoSampleSink(videoTrack)
      for await (const sample of sink.samples()) {
        try {
          timestamps.push(sample.timestamp)
          sample.draw(ctx, 0, 0)
          const frame: number[] = []
          for (let b = 0; b < blocks; b++) {
            frame.push(measure(rects[b]!).avg)
          }
          luminances.push(frame)
          regions.push(extraRects.map(measure))
        } finally {
          sample.close()
        }
      }

      return {
        duration,
        width,
        height,
        timestamps,
        luminances,
        regions,
        hasAudio: audioTrack !== null,
      }
    },
    {
      b64: buffer.toString('base64'),
      mime,
      samples: NORMALIZED_SAMPLES.map((r) => ({ ...r })),
      blocks: FRAME_INDEX_BLOCKS,
      extra: extraRegions,
    },
  )

  return {
    duration: raw.duration,
    width: raw.width,
    height: raw.height,
    frameCount: raw.timestamps.length,
    timestamps: raw.timestamps,
    indices: raw.luminances.map((l) => decodeFrameIndex(l)),
    hasAudio: raw.hasAudio,
    regions: raw.regions,
  }
}

/**
 * Só os timestamps, sem amostrar pixel nenhum (T148).
 *
 * `analyzeClipBuffer` faz um `getImageData` por região em cada quadro — o que é
 * barato em 320×180 e proibitivo nos 600 quadros de 1080p da medição de
 * desempenho, onde a análise passaria a demorar mais que a exportação medida.
 */
export async function readClipTimestamps(
  page: Page,
  buffer: Buffer,
  mime: string,
): Promise<{ duration: number; width: number; height: number; timestamps: number[] }> {
  await installMediabunny(page)

  return page.evaluate(
    async ({ b64, mime }) => {
      const MB = await import(/* @vite-ignore */ '/mediabunny.mjs')

      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
      const blob = new Blob([bytes], { type: mime })
      const input = new MB.Input({ source: new MB.BlobSource(blob), formats: MB.ALL_FORMATS })

      const videoTrack = await input.getPrimaryVideoTrack()
      if (!videoTrack) throw new Error('clipe sem faixa de vídeo')

      const timestamps: number[] = []
      const sink = new MB.VideoSampleSink(videoTrack)
      for await (const sample of sink.samples()) {
        try {
          timestamps.push(sample.timestamp)
        } finally {
          sample.close()
        }
      }

      return {
        duration: await input.computeDuration(),
        width: videoTrack.displayWidth,
        height: videoTrack.displayHeight,
        timestamps,
      }
    },
    { b64: buffer.toString('base64'), mime },
  )
}

/** Lê os timestamps do arquivo que a aplicação acabou de baixar. */
export async function readDownloadedClipTimestamps(page: Page, download: Download) {
  const filePath = await download.path()
  if (!filePath) throw new Error('download sem arquivo em disco')
  return readClipTimestamps(page, fs.readFileSync(filePath), mimeForName(download.suggestedFilename()))
}

export interface ClipAudio {
  /** Taxa após a decimação — os tons da fixture ficam bem abaixo de Nyquist. */
  sampleRate: number
  /** Canal único, mono. */
  samples: number[]
}

/**
 * Extrai o áudio do clipe já decodificado e decimado. A decimação (padrão
 * 8 kHz) reduz o volume trafegado da página para o Node em 6× sem perder as
 * frequências da fixture, cuja maior é 494 Hz.
 */
export async function analyzeClipAudio(
  page: Page,
  buffer: Buffer,
  mime: string,
  targetRate = 8000,
): Promise<ClipAudio> {
  await installMediabunny(page)

  return page.evaluate(
    async ({ b64, mime, targetRate }) => {
      const MB = await import(/* @vite-ignore */ '/mediabunny.mjs')

      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
      const blob = new Blob([bytes], { type: mime })
      const input = new MB.Input({ source: new MB.BlobSource(blob), formats: MB.ALL_FORMATS })

      const track = await input.getPrimaryAudioTrack()
      if (!track) throw new Error('clipe sem faixa de áudio')

      const sink = new MB.AudioBufferSink(track)
      const samples: number[] = []
      let sourceRate = 0
      // Fase acumulada da decimação: preserva o passo entre buffers, evitando
      // o desalinhamento que reiniciar o contador em cada buffer causaria
      let carry = 0

      for await (const wrapped of sink.buffers()) {
        const audio: AudioBuffer = wrapped.buffer
        sourceRate = audio.sampleRate
        const step = audio.sampleRate / targetRate
        const channel = audio.getChannelData(0)
        for (let i = carry; i < channel.length; i += step) {
          samples.push(channel[Math.floor(i)]!)
        }
        // Onde o próximo buffer deve começar para manter o passo constante
        const consumed = Math.ceil((channel.length - carry) / step) * step + carry
        carry = consumed - channel.length
      }

      return { sampleRate: sourceRate > 0 ? targetRate : 0, samples }
    },
    { b64: buffer.toString('base64'), mime, targetRate },
  )
}

/** Extrai o áudio do arquivo que a aplicação acabou de baixar. */
export async function analyzeDownloadedClipAudio(
  page: Page,
  download: Download,
  targetRate = 8000,
): Promise<ClipAudio> {
  const filePath = await download.path()
  if (!filePath) throw new Error('download sem arquivo em disco')
  return analyzeClipAudio(
    page,
    fs.readFileSync(filePath),
    mimeForName(download.suggestedFilename()),
    targetRate,
  )
}

/** Analisa o arquivo que a aplicação acabou de baixar. */
export async function analyzeDownloadedClip(
  page: Page,
  download: Download,
  extraRegions: NormalizedRegion[] = [],
): Promise<ClipInfo> {
  const filePath = await download.path()
  if (!filePath) throw new Error('download sem arquivo em disco')
  return analyzeClipBuffer(
    page,
    fs.readFileSync(filePath),
    mimeForName(download.suggestedFilename()),
    extraRegions,
  )
}

/** Analisa uma fixture de `e2e/fixtures`. */
export async function analyzeFixture(
  page: Page,
  fixtureName: string,
  extraRegions: NormalizedRegion[] = [],
): Promise<ClipInfo> {
  const filePath = path.join(process.cwd(), 'e2e', 'fixtures', fixtureName)
  return analyzeClipBuffer(page, fs.readFileSync(filePath), mimeForName(fixtureName), extraRegions)
}
