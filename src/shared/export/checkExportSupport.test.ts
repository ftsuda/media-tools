import { describe, it, expect, afterEach, vi } from 'vitest'
import { checkExportSupport, checkEncoderSupport } from './checkExportSupport'
import { ExportError } from './types'
import type { MediaInput } from './openMediaInput'

const file = new Blob(['x'], { type: 'video/webm' })

function fakeMedia(): MediaInput {
  return {
    videoTrack: {} as MediaInput['videoTrack'],
    audioTrack: null,
    hasAudio: false,
    width: 320,
    height: 180,
    fps: 25,
    duration: 4,
    sampleRate: 0,
    numberOfChannels: 0,
    dispose: vi.fn(),
  }
}

function withCodecs(enabled: boolean) {
  const globals = globalThis as unknown as Record<string, unknown>
  if (enabled) {
    globals['VideoDecoder'] = class {}
    globals['VideoEncoder'] = class {}
  } else {
    delete globals['VideoDecoder']
    delete globals['VideoEncoder']
  }
}

afterEach(() => {
  withCodecs(false)
})

describe('checkExportSupport', () => {
  it('recusa quando o navegador não tem WebCodecs', async () => {
    withCodecs(false)

    const support = await checkExportSupport(file, { open: async () => fakeMedia() })

    expect(support.supported).toBe(false)
    expect(support.code).toBe('CodecNaoSuportado')
    expect(support.reason).toMatch(/WebCodecs|navegador/i)
  })

  it('recusa quando existe decodificador mas não codificador', async () => {
    withCodecs(true)
    delete (globalThis as unknown as Record<string, unknown>)['VideoEncoder']

    const support = await checkExportSupport(file, { open: async () => fakeMedia() })

    expect(support.supported).toBe(false)
    expect(support.code).toBe('CodecNaoSuportado')
  })

  it('aceita quando os globals existem e a fonte abre', async () => {
    withCodecs(true)
    const media = fakeMedia()

    const support = await checkExportSupport(file, { open: async () => media })

    expect(support.supported).toBe(true)
    expect(support.reason).toBeUndefined()
    // Não pode vazar o Input aberto só para checar suporte
    expect(media.dispose).toHaveBeenCalledTimes(1)
  })

  it('repassa o motivo exato da recusa da fonte', async () => {
    withCodecs(true)

    const support = await checkExportSupport(file, {
      open: async () => {
        throw new ExportError('CodecNaoSuportado', 'codec av1 não decodificável')
      },
    })

    expect(support.supported).toBe(false)
    expect(support.code).toBe('CodecNaoSuportado')
    expect(support.reason).toBe('codec av1 não decodificável')
  })

  it('classifica arquivo ilegível como FonteIlegivel', async () => {
    withCodecs(true)

    const support = await checkExportSupport(file, {
      open: async () => {
        throw new ExportError('FonteIlegivel', 'não foi possível ler o contêiner')
      },
    })

    expect(support).toMatchObject({ supported: false, code: 'FonteIlegivel' })
  })

  it('traduz erro inesperado da abertura em FonteIlegivel', async () => {
    withCodecs(true)

    const support = await checkExportSupport(file, {
      open: async () => {
        throw new TypeError('boom')
      },
    })

    expect(support).toMatchObject({ supported: false, code: 'FonteIlegivel' })
    expect(support.reason).toContain('boom')
  })

  it('expõe os dados da fonte quando aceita, para a interface montar o formulário', async () => {
    withCodecs(true)

    const support = await checkExportSupport(file, { open: async () => fakeMedia() })

    expect(support.info).toMatchObject({ width: 320, height: 180, fps: 25, duration: 4, hasAudio: false })
  })
})

// T146 — a metade da guarda que serve à imagem estática, sem arquivo a abrir
describe('checkEncoderSupport', () => {
  it('aceita quando os globals de WebCodecs existem', () => {
    withCodecs(true)
    expect(checkEncoderSupport()).toEqual({ supported: true })
  })

  it('recusa com o mesmo motivo do caminho completo', () => {
    withCodecs(false)
    const support = checkEncoderSupport()
    expect(support).toMatchObject({ supported: false, code: 'CodecNaoSuportado' })
    expect(support.reason).toMatch(/WebCodecs/i)
  })
})
