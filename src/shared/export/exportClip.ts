import {
  Output,
  BufferTarget,
  Mp4OutputFormat,
  WebMOutputFormat,
  CanvasSource,
  AudioBufferSource,
  VideoSampleSink,
  AudioBufferSink,
} from 'mediabunny'
import type { InputVideoTrack, InputAudioTrack } from 'mediabunny'
import type { Segment } from '../../types'
import { buildTimeline } from './buildTimeline'
import { effectiveSegments } from './effectiveSegments'
import { openMediaInput, FALLBACK_FPS, type MediaInput } from './openMediaInput'
import { exportClipVideo } from './exportClipVideo'
import { exportClipAudio } from './exportClipAudio'
import { selectOutputFormat, type ClipFormat, type FormatChoice } from './selectOutputFormat'
import {
  evenDimension,
  passthroughComposer,
  resolveOutputSize,
  type Dimensions,
  type FrameComposer,
} from './composer'
import {
  ExportError,
  type AudioBufferStream,
  type AudioBufferTarget,
  type ProgressCallback,
  type VideoFrameTarget,
  type VideoSampleStream,
} from './types'

/**
 * T124 — Fachada da exportação offline (DT-015).
 *
 * Orquestra T115–T123 e devolve o `Blob` pronto para download. Todo o acesso a
 * WebCodecs passa por `ExportDeps`, o que mantém o fluxo testável em Vitest —
 * o jsdom não tem codificador nem canvas de verdade.
 */

/** Parcela do progresso reservada ao vídeo; o resto é áudio e finalização. */
const VIDEO_SHARE_WITH_AUDIO = 0.9
const VIDEO_SHARE_WITHOUT_AUDIO = 0.95

export type ClipCanvas = HTMLCanvasElement | OffscreenCanvas

export interface OutputSpec {
  choice: FormatChoice
  canvas: ClipCanvas
  fps: number
  videoBitrate: number
  audioBitrate: number
  sampleRate: number
  numberOfChannels: number
  withAudio: boolean
}

/** Contêiner de saída em construção. */
export interface ClipOutput {
  video: VideoFrameTarget
  audio: AudioBufferTarget | null
  start(): Promise<void>
  finalize(): Promise<ArrayBuffer>
  cancel(): Promise<void>
}

export interface ExportDeps {
  openInput(file: Blob): Promise<MediaInput>
  selectFormat(preferred: ClipFormat, params: Parameters<typeof selectOutputFormat>[1]): Promise<FormatChoice>
  createCanvas(
    width: number,
    height: number,
  ): { canvas: ClipCanvas; ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D }
  createVideoSink(track: InputVideoTrack): VideoSampleStream
  createAudioSink(track: InputAudioTrack): AudioBufferStream
  createOutput(spec: OutputSpec): ClipOutput
}

/**
 * Fonte sem vídeo: o compositor desenha a mesma imagem em todos os quadros e a
 * duração vem só dos trechos declarados (T129).
 */
export interface StillSource {
  width: number
  height: number
  /** Cadência da saída; sem ela, `FALLBACK_FPS`. */
  fps?: number
  /** Limite da linha de tempo declarada para a imagem. */
  duration?: number
}

export interface ExportClipOptions {
  /** Arquivo de vídeo; `null` exige `still`. */
  file: Blob | null
  segments: Segment[]
  /** Fonte estática, quando não há arquivo de vídeo. */
  still?: StillSource | null
  /** Contêiner preferido; cai no outro se o navegador não codificar. */
  format?: ClipFormat
  /** Altura alvo da saída; `null` mantém a resolução da fonte (D12). */
  outputHeight?: number | null
  /**
   * Resolução de saída exata, ignorando `outputHeight`. É o que o TextArt usa:
   * as coordenadas dos overlays são as do canvas de edição, e qualquer escala
   * diferente deslocaria todo mundo.
   */
  outputSize?: Dimensions | null
  videoBitrate?: number
  audioBitrate?: number
  /** `false` exporta mudo mesmo com a fonte tendo áudio. */
  audio?: boolean
  /**
   * Sem nenhum trecho marcado, exporta a mídia inteira. É o comportamento que
   * o TextArt sempre teve; o Frame Extractor exige trecho e deixa `false`.
   */
  fullWhenEmpty?: boolean
  /** Sobrescreve o fps da fonte. */
  fps?: number | null
  composer?: FrameComposer
  baseName?: string
  onProgress?: ProgressCallback
  signal?: AbortSignal
  deps?: Partial<ExportDeps>
}

export interface ExportClipResult {
  blob: Blob
  fileName: string
  mimeType: string
  extension: string
  format: ClipFormat
  width: number
  height: number
  fps: number
  frames: number
  duration: number
  hasAudio: boolean
}

function createCanvas(width: number, height: number) {
  const canvas: ClipCanvas =
    typeof OffscreenCanvas === 'function'
      ? new OffscreenCanvas(width, height)
      : Object.assign(document.createElement('canvas'), { width, height })

  const ctx = canvas.getContext('2d') as
    | CanvasRenderingContext2D
    | OffscreenCanvasRenderingContext2D
    | null
  if (!ctx) {
    throw new ExportError('FonteIlegivel', 'Não foi possível criar o canvas de saída.')
  }
  // Redimensionamento com menos serrilhado; irrelevante na cópia 1:1
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  return { canvas, ctx }
}

function createOutput(spec: OutputSpec): ClipOutput {
  const target = new BufferTarget()
  const output = new Output({
    format: spec.choice.format === 'mp4' ? new Mp4OutputFormat() : new WebMOutputFormat(),
    target,
  })

  const videoSource = new CanvasSource(spec.canvas, {
    codec: spec.choice.videoCodec,
    bitrate: spec.videoBitrate,
  })
  output.addVideoTrack(videoSource, { frameRate: spec.fps })

  let audioSource: AudioBufferSource | null = null
  if (spec.withAudio && spec.choice.audioCodec) {
    // Canais e taxa de amostragem vêm de cada `AudioBuffer` entregue —
    // `AudioEncodingConfig` não os declara
    audioSource = new AudioBufferSource({
      codec: spec.choice.audioCodec,
      bitrate: spec.audioBitrate,
    })
    output.addAudioTrack(audioSource)
  }

  return {
    video: videoSource,
    audio: audioSource,
    start: () => output.start(),
    finalize: async () => {
      await output.finalize()
      if (!target.buffer) {
        throw new ExportError('FonteIlegivel', 'A exportação não produziu dados.')
      }
      return target.buffer
    },
    cancel: () => output.cancel(),
  }
}

const defaultDeps: ExportDeps = {
  openInput: openMediaInput,
  selectFormat: selectOutputFormat,
  createCanvas,
  createVideoSink: (track) => new VideoSampleSink(track),
  createAudioSink: (track) => new AudioBufferSink(track),
  createOutput,
}

export async function exportClip(options: ExportClipOptions): Promise<ExportClipResult> {
  const {
    file,
    segments,
    still = null,
    format = 'mp4',
    outputHeight = null,
    outputSize = null,
    videoBitrate = 5_000_000,
    audioBitrate = 128_000,
    audio = true,
    fullWhenEmpty = false,
    fps: fpsOverride = null,
    composer = passthroughComposer,
    baseName = 'video',
    onProgress,
    signal,
  } = options

  const deps: ExportDeps = { ...defaultDeps, ...options.deps }

  if (signal?.aborted) {
    throw new ExportError('Cancelado', 'A exportação foi cancelada.')
  }

  if (!file && !still) {
    throw new ExportError(
      'FonteIlegivel',
      'Nada a exportar: informe um arquivo de vídeo ou uma fonte estática.',
    )
  }

  onProgress?.(0)

  const media = file ? await deps.openInput(file) : null

  try {
    const sourceFps = media ? media.fps : (still?.fps ?? FALLBACK_FPS)
    const fps = fpsOverride && fpsOverride > 0 ? fpsOverride : sourceFps
    // Imagem estática não tem duração própria: vale a declarada, e sem ela a
    // linha de tempo fica sem limite — quem manda são os trechos (DT-017)
    const sourceDuration = media ? media.duration : (still?.duration ?? Infinity)
    const wanted = fullWhenEmpty ? effectiveSegments(segments, sourceDuration) : segments
    const timeline = buildTimeline(wanted, sourceDuration, fps)

    if (timeline.totalFrames === 0) {
      throw new ExportError(
        'TrechoVazio',
        'Nenhum trecho válido para exportar: marque ao menos um trecho com mais de um quadro.',
      )
    }

    const natural: Dimensions = media
      ? { width: media.width, height: media.height }
      : { width: still!.width, height: still!.height }

    const size = outputSize
      ? { width: evenDimension(outputSize.width), height: evenDimension(outputSize.height) }
      : resolveOutputSize(natural, outputHeight)

    const withAudio = audio && media !== null && media.hasAudio && media.audioTrack !== null
    const sampleRate = media?.sampleRate || 48000
    const numberOfChannels = media?.numberOfChannels || 2

    const choice = await deps.selectFormat(format, {
      width: size.width,
      height: size.height,
      videoBitrate,
      audioBitrate,
      sampleRate,
      numberOfChannels,
      audio: withAudio,
    })

    const { canvas, ctx } = deps.createCanvas(size.width, size.height)
    const output = deps.createOutput({
      choice,
      canvas,
      fps,
      videoBitrate,
      audioBitrate,
      sampleRate,
      numberOfChannels,
      withAudio,
    })

    const writesAudio = withAudio && output.audio !== null
    const videoShare = writesAudio ? VIDEO_SHARE_WITH_AUDIO : VIDEO_SHARE_WITHOUT_AUDIO

    let buffer: ArrayBuffer
    let frames = 0
    try {
      await output.start()

      frames = await exportClipVideo({
        timeline,
        // Sem vídeo de origem, o compositor recebe `null` a cada quadro e a
        // cadência continua vindo da linha de tempo (T129)
        sink: media ? deps.createVideoSink(media.videoTrack) : null,
        target: output.video,
        composer,
        ctx,
        width: size.width,
        height: size.height,
        onProgress: onProgress ? (p) => onProgress(p * videoShare) : undefined,
        signal,
      })

      if (writesAudio && output.audio && media?.audioTrack) {
        await exportClipAudio({
          timeline,
          sink: deps.createAudioSink(media.audioTrack),
          target: output.audio,
          sampleRate: media.sampleRate,
          numberOfChannels: media.numberOfChannels,
          signal,
        })
        onProgress?.(VIDEO_SHARE_WITHOUT_AUDIO)
      }

      buffer = await output.finalize()
    } catch (error) {
      // Cancelar libera o codificador; sem isso o navegador segura memória
      // até a aba ser recarregada
      await output.cancel().catch(() => {})
      throw error
    }

    onProgress?.(1)

    return {
      blob: new Blob([buffer], { type: choice.mimeType }),
      fileName: `${baseName}-trecho.${choice.extension}`,
      mimeType: choice.mimeType,
      extension: choice.extension,
      format: choice.format,
      width: size.width,
      height: size.height,
      fps,
      // O que foi escrito, não o que foi planejado — se um cancelamento ou uma
      // fonte truncada encurtar a saída, o metadado acompanha
      frames,
      duration: fps > 0 ? frames / fps : 0,
      hasAudio: writesAudio,
    }
  } finally {
    media?.dispose()
  }
}
