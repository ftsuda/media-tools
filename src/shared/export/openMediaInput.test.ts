import { describe, it, expect, beforeEach, vi } from 'vitest'
import { openMediaInput } from './openMediaInput'
import { ExportError } from './types'

/**
 * `Input` é substituído por um duplo: abrir um arquivo de verdade exigiria
 * WebCodecs, que não existe no jsdom. O que se verifica aqui é o contrato —
 * quais faixas são expostas, como fps e dimensões são derivados e qual erro
 * tipado sai de cada recusa.
 */
const mocks = vi.hoisted(() => ({
  stub: null as unknown as Record<string, unknown>,
  constructed: [] as { options: { source: unknown; formats: unknown } }[],
}))

vi.mock('mediabunny', () => ({
  ALL_FORMATS: ['todos'],
  BlobSource: class BlobSource {
    constructor(readonly blob: Blob) {}
  },
  Input: class Input {
    constructor(options: { source: unknown; formats: unknown }) {
      mocks.constructed.push({ options })
      Object.assign(this, mocks.stub)
    }
  },
}))

function videoTrack(overrides: Record<string, unknown> = {}) {
  return {
    canDecode: vi.fn().mockResolvedValue(true),
    getCodec: vi.fn().mockResolvedValue('vp9'),
    getSquarePixelWidth: vi.fn().mockResolvedValue(320),
    getSquarePixelHeight: vi.fn().mockResolvedValue(180),
    getRotation: vi.fn().mockResolvedValue(0),
    computePacketStats: vi
      .fn()
      .mockResolvedValue({ packetCount: 100, averagePacketRate: 25, averageBitrate: 1000 }),
    computeDuration: vi.fn().mockResolvedValue(4),
    ...overrides,
  }
}

function audioTrack(overrides: Record<string, unknown> = {}) {
  return {
    canDecode: vi.fn().mockResolvedValue(true),
    getCodec: vi.fn().mockResolvedValue('opus'),
    getNumberOfChannels: vi.fn().mockResolvedValue(2),
    getSampleRate: vi.fn().mockResolvedValue(48000),
    ...overrides,
  }
}

function stubInput(overrides: Record<string, unknown> = {}) {
  return {
    getPrimaryVideoTrack: vi.fn().mockResolvedValue(videoTrack()),
    getPrimaryAudioTrack: vi.fn().mockResolvedValue(null),
    computeDuration: vi.fn().mockResolvedValue(4),
    dispose: vi.fn(),
    ...overrides,
  }
}

const file = new Blob(['x'], { type: 'video/webm' })

beforeEach(() => {
  mocks.constructed = []
  mocks.stub = stubInput()
})

describe('openMediaInput', () => {
  it('abre o arquivo com BlobSource e todos os formatos conhecidos', async () => {
    const media = await openMediaInput(file)

    expect(mocks.constructed).toHaveLength(1)
    expect(mocks.constructed[0]!.options.formats).toEqual(['todos'])
    expect((mocks.constructed[0]!.options.source as { blob: Blob }).blob).toBe(file)
    media.dispose()
  })

  // A duração do contêiner é o máximo entre as faixas. Com o áudio terminando
  // depois do vídeo, a linha de tempo ganhava um rabo sem quadro para preencher
  // e a saída terminava congelada ou preta.
  it('a duração vem da faixa de vídeo, não do contêiner', async () => {
    const track = videoTrack({ computeDuration: vi.fn().mockResolvedValue(9.5) })
    mocks.stub = stubInput({
      getPrimaryVideoTrack: vi.fn().mockResolvedValue(track),
      getPrimaryAudioTrack: vi.fn().mockResolvedValue(audioTrack()),
      computeDuration: vi.fn().mockResolvedValue(10.4),
    })

    const media = await openMediaInput(file)

    expect(media.duration).toBe(9.5)
    expect(track.computeDuration).toHaveBeenCalled()
    media.dispose()
  })

  it('expõe faixa de vídeo, dimensões, fps e duração', async () => {
    const media = await openMediaInput(file)

    expect(media.videoTrack).not.toBeNull()
    expect(media.width).toBe(320)
    expect(media.height).toBe(180)
    expect(media.fps).toBe(25)
    expect(media.duration).toBe(4)
  })

  it('expõe a faixa de áudio quando existe', async () => {
    mocks.stub = stubInput({ getPrimaryAudioTrack: vi.fn().mockResolvedValue(audioTrack()) })

    const media = await openMediaInput(file)

    expect(media.audioTrack).not.toBeNull()
    expect(media.hasAudio).toBe(true)
    expect(media.sampleRate).toBe(48000)
    expect(media.numberOfChannels).toBe(2)
  })

  it('sem faixa de áudio, hasAudio é false', async () => {
    const media = await openMediaInput(file)

    expect(media.audioTrack).toBeNull()
    expect(media.hasAudio).toBe(false)
  })

  it('ignora a faixa de áudio que o navegador não sabe decodificar', async () => {
    // O vídeo ainda pode ser exportado — só sai mudo
    mocks.stub = stubInput({
      getPrimaryAudioTrack: vi
        .fn()
        .mockResolvedValue(audioTrack({ canDecode: vi.fn().mockResolvedValue(false) })),
    })

    const media = await openMediaInput(file)

    expect(media.audioTrack).toBeNull()
    expect(media.hasAudio).toBe(false)
  })

  it('troca largura e altura quando o vídeo está rotacionado em 90°', async () => {
    mocks.stub = stubInput({
      getPrimaryVideoTrack: vi
        .fn()
        .mockResolvedValue(videoTrack({ getRotation: vi.fn().mockResolvedValue(90) })),
    })

    const media = await openMediaInput(file)

    expect(media.width).toBe(180)
    expect(media.height).toBe(320)
  })

  it('arredonda o fps medido sem destruir taxas fracionárias', async () => {
    mocks.stub = stubInput({
      getPrimaryVideoTrack: vi.fn().mockResolvedValue(
        videoTrack({
          computePacketStats: vi.fn().mockResolvedValue({
            packetCount: 300,
            averagePacketRate: 29.970029970029973,
            averageBitrate: 1000,
          }),
        }),
      ),
    })

    const media = await openMediaInput(file)

    expect(media.fps).toBe(29.97)
  })

  it('recusa arquivo sem faixa de vídeo com FonteIlegivel', async () => {
    mocks.stub = stubInput({ getPrimaryVideoTrack: vi.fn().mockResolvedValue(null) })

    await expect(openMediaInput(file)).rejects.toMatchObject({ code: 'FonteIlegivel' })
    expect(mocks.stub.dispose).toHaveBeenCalled()
  })

  it('recusa vídeo indecodificável com CodecNaoSuportado e informa o codec', async () => {
    mocks.stub = stubInput({
      getPrimaryVideoTrack: vi.fn().mockResolvedValue(
        videoTrack({
          canDecode: vi.fn().mockResolvedValue(false),
          getCodec: vi.fn().mockResolvedValue('av1'),
        }),
      ),
    })

    const error = await openMediaInput(file).catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ExportError)
    expect((error as ExportError).code).toBe('CodecNaoSuportado')
    expect((error as ExportError).message).toContain('av1')
  })

  it('traduz falha de leitura do contêiner em FonteIlegivel', async () => {
    mocks.stub = stubInput({
      getPrimaryVideoTrack: vi.fn().mockRejectedValue(new Error('formato desconhecido')),
    })

    await expect(openMediaInput(file)).rejects.toMatchObject({ code: 'FonteIlegivel' })
    expect(mocks.stub.dispose).toHaveBeenCalled()
  })

  it('dispose libera o Input', async () => {
    const media = await openMediaInput(file)
    media.dispose()

    expect(mocks.stub.dispose).toHaveBeenCalledTimes(1)
  })

  it('usa 30 fps quando a fonte não permite medir a taxa', async () => {
    mocks.stub = stubInput({
      getPrimaryVideoTrack: vi.fn().mockResolvedValue(
        videoTrack({
          computePacketStats: vi
            .fn()
            .mockResolvedValue({ packetCount: 0, averagePacketRate: 0, averageBitrate: 0 }),
        }),
      ),
    })

    const media = await openMediaInput(file)

    expect(media.fps).toBe(30)
  })
})
