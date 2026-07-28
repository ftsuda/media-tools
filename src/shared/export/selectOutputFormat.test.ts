import { describe, it, expect } from 'vitest'
import { selectOutputFormat } from './selectOutputFormat'
import type { EncoderProbe } from './selectOutputFormat'

const params = {
  width: 1280,
  height: 720,
  videoBitrate: 5_000_000,
  audioBitrate: 128_000,
  sampleRate: 48000,
  numberOfChannels: 2,
  audio: true,
}

function probe(supported: string[]): EncoderProbe {
  return {
    canEncodeVideo: async (codec) => supported.includes(codec),
    canEncodeAudio: async (codec) => supported.includes(codec),
  }
}

describe('selectOutputFormat', () => {
  it('respeita a preferência quando o navegador suporta os dois codecs', async () => {
    const choice = await selectOutputFormat('mp4', params, probe(['avc', 'aac', 'vp9', 'opus']))

    expect(choice).toMatchObject({
      format: 'mp4',
      videoCodec: 'avc',
      audioCodec: 'aac',
      extension: 'mp4',
      mimeType: 'video/mp4',
    })
  })

  it('escolhe WebM quando é o formato pedido', async () => {
    const choice = await selectOutputFormat('webm', params, probe(['avc', 'aac', 'vp9', 'opus']))

    expect(choice).toMatchObject({
      format: 'webm',
      videoCodec: 'vp9',
      audioCodec: 'opus',
      extension: 'webm',
      mimeType: 'video/webm',
    })
  })

  it('cai para o outro formato quando o codec de vídeo preferido não é suportado', async () => {
    const choice = await selectOutputFormat('mp4', params, probe(['vp9', 'opus']))

    expect(choice.format).toBe('webm')
    expect(choice.videoCodec).toBe('vp9')
  })

  it('prefere o formato que também codifica áudio', async () => {
    // H.264 existe, mas AAC não: WebM entrega vídeo E áudio
    const choice = await selectOutputFormat('mp4', params, probe(['avc', 'vp9', 'opus']))

    expect(choice.format).toBe('webm')
    expect(choice.audioCodec).toBe('opus')
  })

  it('mantém a preferência quando o áudio não é pedido', async () => {
    const choice = await selectOutputFormat('mp4', { ...params, audio: false }, probe(['avc', 'vp9', 'opus']))

    expect(choice.format).toBe('mp4')
    expect(choice.audioCodec).toBeNull()
  })

  it('exporta sem áudio quando nenhum formato codifica áudio', async () => {
    const choice = await selectOutputFormat('mp4', params, probe(['avc']))

    expect(choice.format).toBe('mp4')
    expect(choice.audioCodec).toBeNull()
  })

  it('recusa com CodecNaoSuportado quando nenhum codec de vídeo serve', async () => {
    await expect(selectOutputFormat('mp4', params, probe(['aac', 'opus']))).rejects.toMatchObject({
      code: 'CodecNaoSuportado',
    })
  })

  it('consulta o suporte com a resolução e o bitrate reais', async () => {
    const seen: unknown[] = []
    const spy: EncoderProbe = {
      canEncodeVideo: async (codec, options) => {
        seen.push({ codec, options })
        return true
      },
      canEncodeAudio: async () => true,
    }

    await selectOutputFormat('mp4', params, spy)

    expect(seen[0]).toEqual({
      codec: 'avc',
      options: { width: 1280, height: 720, bitrate: 5_000_000 },
    })
  })
})
