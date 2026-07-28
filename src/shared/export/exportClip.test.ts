import { describe, it, expect, vi } from 'vitest'
import { exportClip } from './exportClip'
import type { ClipOutput, ExportDeps, OutputSpec } from './exportClip'
import type { MediaInput } from './openMediaInput'
import { ExportError } from './types'
import type { DrawableFrame } from './types'

const FPS = 25
const file = new Blob(['x'], { type: 'video/webm' })

function fakeMedia(overrides: Partial<MediaInput> = {}): MediaInput {
  return {
    videoTrack: { id: 'video' } as unknown as MediaInput['videoTrack'],
    audioTrack: { id: 'audio' } as unknown as MediaInput['audioTrack'],
    hasAudio: true,
    width: 320,
    height: 180,
    fps: FPS,
    duration: 4,
    sampleRate: 48000,
    numberOfChannels: 2,
    dispose: vi.fn(),
    ...overrides,
  }
}

function fakeFrame(timestamp: number): DrawableFrame {
  return {
    timestamp,
    duration: 1 / FPS,
    displayWidth: 320,
    displayHeight: 180,
    draw: vi.fn(),
    close: vi.fn(),
  }
}

function fakeAudioBuffer(length: number): AudioBuffer {
  const data = [new Float32Array(length), new Float32Array(length)]
  return {
    length,
    sampleRate: 48000,
    numberOfChannels: 2,
    duration: length / 48000,
    getChannelData: (channel: number) => data[channel]!,
  } as unknown as AudioBuffer
}

interface Harness {
  deps: Partial<ExportDeps>
  media: MediaInput
  outputs: { spec: OutputSpec; started: boolean; canceled: boolean; frames: number }[]
  canvases: { width: number; height: number }[]
  formatParams: unknown[]
}

function harness(options: { media?: MediaInput; onAdd?: () => void } = {}): Harness {
  const media = options.media ?? fakeMedia()
  const outputs: Harness['outputs'] = []
  const canvases: Harness['canvases'] = []
  const formatParams: unknown[] = []

  const deps: Partial<ExportDeps> = {
    openInput: async () => media,
    selectFormat: async (preferred, params) => {
      formatParams.push(params)
      return preferred === 'mp4'
        ? {
            format: 'mp4',
            videoCodec: 'avc',
            audioCodec: 'aac',
            mimeType: 'video/mp4',
            extension: 'mp4',
          }
        : {
            format: 'webm',
            videoCodec: 'vp9',
            audioCodec: 'opus',
            mimeType: 'video/webm',
            extension: 'webm',
          }
    },
    createCanvas: (width, height) => {
      canvases.push({ width, height })
      return {
        canvas: { width, height } as unknown as HTMLCanvasElement,
        ctx: { clearRect: vi.fn(), drawImage: vi.fn() } as unknown as CanvasRenderingContext2D,
      }
    },
    createVideoSink: () => ({
      async *samples(start: number, end: number) {
        for (let i = Math.floor(start * FPS); i / FPS < end; i++) {
          yield fakeFrame(i / FPS)
        }
      },
    }),
    createAudioSink: () => ({
      async *buffers(start: number, end: number) {
        yield { buffer: fakeAudioBuffer(Math.round((end - start) * 48000)), timestamp: start, duration: end - start }
      },
    }),
    createOutput: (spec) => {
      const record = { spec, started: false, canceled: false, frames: 0 }
      outputs.push(record)
      const output: ClipOutput = {
        video: {
          add: async () => {
            record.frames++
            options.onAdd?.()
          },
        },
        audio: spec.withAudio ? { add: async () => {} } : null,
        start: async () => {
          record.started = true
        },
        finalize: async () => new Uint8Array([1, 2, 3]).buffer,
        cancel: async () => {
          record.canceled = true
        },
      }
      return output
    },
  }

  return { deps, media, outputs, canvases, formatParams }
}

describe('exportClip', () => {
  it('exporta um trecho e devolve o Blob com os metadados da saída', async () => {
    const h = harness()

    const result = await exportClip({
      file,
      segments: [{ start: 0, end: 1 }],
      baseName: 'ferias',
      deps: h.deps,
    })

    expect(result.blob.type).toBe('video/mp4')
    expect(result.fileName).toBe('ferias-trecho.mp4')
    expect(result.frames).toBe(25)
    expect(result.duration).toBeCloseTo(1, 6)
    expect(result.width).toBe(320)
    expect(result.height).toBe(180)
    expect(result.fps).toBe(FPS)
    expect(result.hasAudio).toBe(true)
    expect(h.outputs[0]!.started).toBe(true)
    expect(h.outputs[0]!.frames).toBe(25)
    expect(h.media.dispose).toHaveBeenCalledTimes(1)
  })

  it('soma trechos não contíguos em uma saída contínua', async () => {
    const h = harness()

    const result = await exportClip({
      file,
      segments: [
        { start: 3, end: 3.4 },
        { start: 0, end: 0.4 },
      ],
      deps: h.deps,
    })

    expect(result.frames).toBe(20)
    expect(result.duration).toBeCloseTo(0.8, 6)
  })

  it('exporta mudo quando o usuário pede sem áudio', async () => {
    const h = harness()

    const result = await exportClip({
      file,
      segments: [{ start: 0, end: 1 }],
      audio: false,
      deps: h.deps,
    })

    expect(result.hasAudio).toBe(false)
    expect(h.outputs[0]!.spec.withAudio).toBe(false)
    expect(h.formatParams[0]).toMatchObject({ audio: false })
  })

  it('exporta mudo quando a fonte não tem áudio', async () => {
    const h = harness({ media: fakeMedia({ hasAudio: false, audioTrack: null }) })

    const result = await exportClip({ file, segments: [{ start: 0, end: 1 }], deps: h.deps })

    expect(result.hasAudio).toBe(false)
    expect(h.outputs[0]!.spec.withAudio).toBe(false)
  })

  it('respeita a altura de saída pedida, com dimensões pares', async () => {
    const h = harness()

    const result = await exportClip({
      file,
      segments: [{ start: 0, end: 1 }],
      outputHeight: 90,
      deps: h.deps,
    })

    expect(h.canvases[0]).toEqual({ width: 160, height: 90 })
    expect(result.width).toBe(160)
    expect(result.height).toBe(90)
  })

  it('usa o formato pedido e o repassa ao contêiner', async () => {
    const h = harness()

    const result = await exportClip({
      file,
      segments: [{ start: 0, end: 1 }],
      format: 'webm',
      deps: h.deps,
    })

    expect(result.format).toBe('webm')
    expect(result.fileName.endsWith('.webm')).toBe(true)
    expect(h.outputs[0]!.spec.choice.videoCodec).toBe('vp9')
  })

  it('permite sobrescrever o fps da fonte', async () => {
    const h = harness()

    const result = await exportClip({
      file,
      segments: [{ start: 0, end: 1 }],
      fps: 10,
      deps: h.deps,
    })

    expect(result.fps).toBe(10)
    expect(result.frames).toBe(10)
    expect(h.outputs[0]!.spec.fps).toBe(10)
  })

  it('reporta progresso monotônico terminando em 1', async () => {
    const h = harness()
    const progress: number[] = []

    await exportClip({
      file,
      segments: [{ start: 0, end: 1 }],
      onProgress: (p) => progress.push(p),
      deps: h.deps,
    })

    expect(progress[0]).toBe(0)
    expect(progress[progress.length - 1]).toBe(1)
    for (let i = 1; i < progress.length; i++) {
      expect(progress[i]!).toBeGreaterThanOrEqual(progress[i - 1]!)
    }
    expect(progress.every((p) => p >= 0 && p <= 1)).toBe(true)
  })

  describe('fonte estática (T129)', () => {
    it('gera (fim − início) × fps quadros da mesma imagem, sem abrir arquivo', async () => {
      const h = harness()
      const openInput = vi.fn(async () => h.media)
      const composed: (DrawableFrame | null)[] = []

      const result = await exportClip({
        file: null,
        still: { width: 400, height: 300, fps: 20, duration: 10 },
        segments: [{ start: 0, end: 3 }],
        composer: (frame) => {
          composed.push(frame)
        },
        deps: { ...h.deps, openInput },
      })

      expect(openInput).not.toHaveBeenCalled()
      expect(result.frames).toBe(60)
      expect(result.duration).toBeCloseTo(3, 6)
      expect(result.hasAudio).toBe(false)
      expect(result.width).toBe(400)
      expect(result.height).toBe(300)
      // Sem fonte de vídeo, o compositor recebe `null` em todos os quadros
      expect(composed).toHaveLength(60)
      expect(composed.every((f) => f === null)).toBe(true)
    })

    it('limita o trecho à duração declarada da imagem', async () => {
      const h = harness()

      const result = await exportClip({
        file: null,
        still: { width: 100, height: 100, fps: 10, duration: 4 },
        segments: [{ start: 3, end: 9 }],
        deps: h.deps,
      })

      expect(result.frames).toBe(10)
    })

    it('recusa quando não há nem arquivo nem fonte estática', async () => {
      const h = harness()

      await expect(
        exportClip({ file: null, segments: [{ start: 0, end: 1 }], deps: h.deps }),
      ).rejects.toMatchObject({ code: 'FonteIlegivel' })
    })
  })

  describe('sem trecho marcado', () => {
    it('recusa por padrão — o trecho é obrigatório', async () => {
      const h = harness()

      await expect(
        exportClip({ file, segments: [], deps: h.deps }),
      ).rejects.toMatchObject({ code: 'TrechoVazio' })
    })

    it('com fullWhenEmpty, exporta a mídia inteira', async () => {
      const h = harness()

      const result = await exportClip({
        file,
        segments: [],
        fullWhenEmpty: true,
        deps: h.deps,
      })

      // A fixture tem 4 s a 25 fps
      expect(result.frames).toBe(100)
      expect(result.duration).toBeCloseTo(4, 6)
    })
  })

  it('outputSize substitui a resolução da fonte, arredondando para par', async () => {
    const h = harness()

    const result = await exportClip({
      file,
      segments: [{ start: 0, end: 1 }],
      outputSize: { width: 405, height: 721 },
      // Ignorado quando outputSize é informado
      outputHeight: 90,
      deps: h.deps,
    })

    expect(h.canvases[0]).toEqual({ width: 406, height: 722 })
    expect(result.width).toBe(406)
    expect(result.height).toBe(722)
  })

  describe('erros tipados', () => {
    it('TrechoVazio quando não sobra nenhum quadro', async () => {
      const h = harness()

      await expect(
        exportClip({ file, segments: [{ start: 1, end: 1 }], deps: h.deps }),
      ).rejects.toMatchObject({ code: 'TrechoVazio' })

      // Não chega a abrir o codificador
      expect(h.outputs).toHaveLength(0)
      expect(h.media.dispose).toHaveBeenCalledTimes(1)
    })

    it('FonteIlegivel vem da abertura e não deixa nada aberto', async () => {
      const h = harness()
      const deps = {
        ...h.deps,
        openInput: async () => {
          throw new ExportError('FonteIlegivel', 'contêiner corrompido')
        },
      }

      await expect(
        exportClip({ file, segments: [{ start: 0, end: 1 }], deps }),
      ).rejects.toMatchObject({ code: 'FonteIlegivel' })
      expect(h.outputs).toHaveLength(0)
    })

    it('CodecNaoSuportado vem da seleção de formato', async () => {
      const h = harness()
      const deps = {
        ...h.deps,
        selectFormat: async () => {
          throw new ExportError('CodecNaoSuportado', 'sem H.264 nem VP9')
        },
      }

      await expect(
        exportClip({ file, segments: [{ start: 0, end: 1 }], deps }),
      ).rejects.toMatchObject({ code: 'CodecNaoSuportado' })
      expect(h.media.dispose).toHaveBeenCalledTimes(1)
    })

    it('Cancelado interrompe, cancela o contêiner e libera a fonte (T122)', async () => {
      const controller = new AbortController()
      const h = harness({
        onAdd: () => {
          if (h.outputs[0]!.frames >= 5) controller.abort()
        },
      })

      await expect(
        exportClip({
          file,
          segments: [{ start: 0, end: 2 }],
          signal: controller.signal,
          deps: h.deps,
        }),
      ).rejects.toMatchObject({ code: 'Cancelado' })

      expect(h.outputs[0]!.frames).toBeLessThan(50)
      expect(h.outputs[0]!.canceled).toBe(true)
      expect(h.media.dispose).toHaveBeenCalledTimes(1)
    })

    it('Cancelado antes de começar não abre a fonte', async () => {
      const h = harness()
      const openInput = vi.fn(async () => h.media)

      await expect(
        exportClip({
          file,
          segments: [{ start: 0, end: 1 }],
          signal: AbortSignal.abort(),
          deps: { ...h.deps, openInput },
        }),
      ).rejects.toMatchObject({ code: 'Cancelado' })

      expect(openInput).not.toHaveBeenCalled()
    })
  })
})
