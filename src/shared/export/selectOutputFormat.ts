import { canEncodeVideo, canEncodeAudio } from 'mediabunny'
import type { VideoCodec, AudioCodec } from 'mediabunny'
import { ExportError } from './types'

/**
 * T121 — Escolha de contêiner e codec (D07).
 *
 * O `Output` escreve MP4 ou WebM direto, com duração declarada e índice — não
 * existe mais a etapa de conversão pós-gravação nem a escolha "MKV (rápido) /
 * MP4 (compatível)", que só existia porque o muxer MP4 da gravação em tempo real
 * gerava timestamps deslocados.
 *
 * A preferência do usuário é respeitada sempre que o navegador conseguir
 * codificar; quando não conseguir, o outro formato é usado — e isso é
 * consultado ANTES de começar, não descoberto no meio da exportação.
 */

export type ClipFormat = 'mp4' | 'webm'

export interface FormatSpec {
  videoCodec: VideoCodec
  audioCodec: AudioCodec
  mimeType: string
  extension: string
}

const SPECS: Record<ClipFormat, FormatSpec> = {
  mp4: { videoCodec: 'avc', audioCodec: 'aac', mimeType: 'video/mp4', extension: 'mp4' },
  webm: { videoCodec: 'vp9', audioCodec: 'opus', mimeType: 'video/webm', extension: 'webm' },
}

export interface FormatParams {
  width: number
  height: number
  videoBitrate: number
  audioBitrate: number
  sampleRate: number
  numberOfChannels: number
  /** Se o trecho deve levar áudio. */
  audio: boolean
}

export interface FormatChoice {
  format: ClipFormat
  videoCodec: VideoCodec
  /** `null` quando a saída não terá faixa de áudio. */
  audioCodec: AudioCodec | null
  mimeType: string
  extension: string
}

export interface EncoderProbe {
  canEncodeVideo(
    codec: VideoCodec,
    options: { width: number; height: number; bitrate: number },
  ): Promise<boolean>
  canEncodeAudio(
    codec: AudioCodec,
    options: { numberOfChannels: number; sampleRate: number; bitrate: number },
  ): Promise<boolean>
}

const defaultProbe: EncoderProbe = {
  canEncodeVideo: (codec, options) => canEncodeVideo(codec, options),
  canEncodeAudio: (codec, options) => canEncodeAudio(codec, options),
}

export async function selectOutputFormat(
  preferred: ClipFormat,
  params: FormatParams,
  probe: EncoderProbe = defaultProbe,
): Promise<FormatChoice> {
  const order: ClipFormat[] = preferred === 'mp4' ? ['mp4', 'webm'] : ['webm', 'mp4']
  const videoOnly: FormatChoice[] = []

  for (const format of order) {
    const spec = SPECS[format]

    const videoOk = await probe.canEncodeVideo(spec.videoCodec, {
      width: params.width,
      height: params.height,
      bitrate: params.videoBitrate,
    })
    if (!videoOk) continue

    const audioOk =
      params.audio &&
      (await probe.canEncodeAudio(spec.audioCodec, {
        numberOfChannels: params.numberOfChannels,
        sampleRate: params.sampleRate,
        bitrate: params.audioBitrate,
      }))

    const choice: FormatChoice = {
      format,
      videoCodec: spec.videoCodec,
      audioCodec: audioOk ? spec.audioCodec : null,
      mimeType: spec.mimeType,
      extension: spec.extension,
    }

    // Formato que atende tudo o que foi pedido: decidido
    if (!params.audio || audioOk) return choice
    videoOnly.push(choice)
  }

  // Nenhum formato codifica o áudio — melhor entregar o vídeo mudo do que
  // recusar a exportação inteira
  if (videoOnly.length > 0) return videoOnly[0]!

  throw new ExportError(
    'CodecNaoSuportado',
    'Este navegador não sabe codificar vídeo em H.264 nem em VP9.',
  )
}
