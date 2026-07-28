import { describe, it, expect, vi } from 'vitest'
import { exportClipVideo } from './exportClipVideo'
import { buildTimeline } from './buildTimeline'
import { passthroughComposer } from './composer'
import type { FrameComposer, FrameContext } from './composer'
import type { DrawableFrame, VideoSampleStream, VideoFrameTarget } from './types'

const FPS = 25
const STEP = 1 / FPS

interface FakeFrame extends DrawableFrame {
  closeCount: number
}

function makeFrame(timestamp: number): FakeFrame {
  const frame: FakeFrame = {
    timestamp,
    duration: STEP,
    displayWidth: 320,
    displayHeight: 180,
    closeCount: 0,
    draw: vi.fn(),
    close: () => {
      frame.closeCount++
    },
  }
  return frame
}

/**
 * Fonte falsa com a mesma semântica de `VideoSampleSink.samples`: entrega os
 * quadros em ordem de apresentação, começando no quadro que CONTÉM o instante
 * inicial (e não no primeiro depois dele).
 */
function fakeSink(count: number, fps = FPS) {
  const created: FakeFrame[] = []
  const yielded: FakeFrame[] = []

  const sink: VideoSampleStream = {
    async *samples(start: number, end: number) {
      for (let i = 0; i < count; i++) {
        const timestamp = i / fps
        if (timestamp + 1 / fps <= start) continue
        if (timestamp >= end) break
        const frame = makeFrame(timestamp)
        created.push(frame)
        yielded.push(frame)
        yield frame
      }
    },
  }

  return { sink, created, yielded }
}

function fakeTarget() {
  const calls: { timestamp: number; duration: number }[] = []
  const target: VideoFrameTarget = {
    add: async (timestamp, duration) => {
      calls.push({ timestamp, duration })
    },
  }
  return { target, calls }
}

function fakeCanvas() {
  return {
    ctx: { clearRect: vi.fn(), drawImage: vi.fn() } as unknown as CanvasRenderingContext2D,
    width: 320,
    height: 180,
  }
}

describe('exportClipVideo', () => {
  it('escreve exatamente o número de quadros da linha de tempo', async () => {
    const timeline = buildTimeline([{ start: 0, end: 1 }], 4, FPS)
    const { sink } = fakeSink(100)
    const { target, calls } = fakeTarget()

    const written = await exportClipVideo({
      timeline,
      sink,
      target,
      composer: passthroughComposer,
      ...fakeCanvas(),
    })

    expect(written).toBe(25)
    expect(calls).toHaveLength(25)
  })

  it('usa timestamps de saída contínuos e monotônicos, com passo fixo (DT-017)', async () => {
    const timeline = buildTimeline(
      [
        { start: 0, end: 0.4 },
        { start: 2, end: 2.4 },
        { start: 3, end: 3.4 },
      ],
      4,
      FPS,
    )
    const { sink } = fakeSink(100)
    const { target, calls } = fakeTarget()

    await exportClipVideo({
      timeline,
      sink,
      target,
      composer: passthroughComposer,
      ...fakeCanvas(),
    })

    expect(calls).toHaveLength(30)
    calls.forEach((call, i) => {
      expect(call.timestamp).toBeCloseTo(i * STEP, 9)
      expect(call.duration).toBeCloseTo(STEP, 9)
    })
    // Nenhum salto na emenda: o quadro 10 é o primeiro do segundo trecho e
    // continua a numeração do primeiro (D01)
    expect(calls[10]!.timestamp - calls[9]!.timestamp).toBeCloseTo(STEP, 9)
  })

  it('alimenta o compositor com o instante da FONTE de cada trecho', async () => {
    const timeline = buildTimeline(
      [
        { start: 0, end: 0.08 },
        { start: 2, end: 2.08 },
      ],
      4,
      FPS,
    )
    const { sink } = fakeSink(100)
    const { target } = fakeTarget()
    const seen: FrameContext[] = []
    const composer: FrameComposer = (_frame, context) => {
      seen.push({ ...context })
    }

    await exportClipVideo({ timeline, sink, target, composer, ...fakeCanvas() })

    expect(seen.map((c) => c.frameIndex)).toEqual([0, 1, 2, 3])
    expect(seen.map((c) => Number(c.sourceTime.toFixed(3)))).toEqual([0, 0.04, 2, 2.04])
    expect(seen.map((c) => Number(c.outputTime.toFixed(3)))).toEqual([0, 0.04, 0.08, 0.12])
  })

  it('escolhe o quadro da fonte que cobre o instante pedido', async () => {
    // Trecho começando fora da grade de quadros: 0,1 s cai dentro do quadro
    // que começa em 0,08 s
    const timeline = buildTimeline([{ start: 0.1, end: 0.18 }], 4, FPS)
    const { sink } = fakeSink(100)
    const { target } = fakeTarget()
    const drawn: (number | null)[] = []
    const composer: FrameComposer = (frame) => {
      drawn.push(frame ? Number(frame.timestamp.toFixed(3)) : null)
    }

    await exportClipVideo({ timeline, sink, target, composer, ...fakeCanvas() })

    expect(drawn).toEqual([0.08, 0.12])
  })

  it('sem fonte de vídeo (imagem estática), entrega null ao compositor e mantém a cadência', async () => {
    const timeline = buildTimeline([{ start: 0, end: 1 }], 4, FPS)
    const { target, calls } = fakeTarget()
    const drawn: (DrawableFrame | null)[] = []

    const written = await exportClipVideo({
      timeline,
      sink: null,
      target,
      composer: (frame) => {
        drawn.push(frame)
      },
      ...fakeCanvas(),
    })

    expect(written).toBe(25)
    expect(calls).toHaveLength(25)
    expect(drawn.every((frame) => frame === null)).toBe(true)
  })

  // Defeito relatado: tela preta nos segundos finais do arquivo exportado.
  // A raiz está em `openMediaInput` (a duração vinha do contêiner, e não da
  // faixa de vídeo); aqui fica a rede de proteção, para que nenhuma fonte
  // truncada volte a produzir preto.
  describe('a fonte acaba antes do trecho pedido', () => {
    it('a cauda repete o último quadro, e não pinta preto', async () => {
      // Faixa de vídeo termina em 3 s, trecho pedido vai até 4 s
      const timeline = buildTimeline([{ start: 0, end: 4 }], 4, FPS)
      const { sink } = fakeSink(75)
      const { target } = fakeTarget()
      const drawn: (number | null)[] = []

      await exportClipVideo({
        timeline,
        sink,
        target,
        composer: (frame) => {
          drawn.push(frame ? Number(frame.timestamp.toFixed(3)) : null)
        },
        ...fakeCanvas(),
      })

      expect(drawn).toHaveLength(100)
      expect(drawn.slice(75).every((t) => t === 2.96)).toBe(true)
    })

    it('sem quadro, o compositor padrão deixa o canvas como está', () => {
      const { ctx, width, height } = fakeCanvas()
      passthroughComposer(null, {
        ctx,
        width,
        height,
        sourceTime: 0,
        outputTime: 0,
        frameIndex: 0,
      })
      // `clearRect` deixaria o canvas transparente, que o codificador grava
      // como preto — era exatamente o defeito
      expect(ctx.clearRect).not.toHaveBeenCalled()
    })
  })

  describe('memória (T119)', () => {
    it('fecha cada quadro decodificado exatamente uma vez', async () => {
      const timeline = buildTimeline(
        [
          { start: 0, end: 0.4 },
          { start: 2, end: 2.4 },
        ],
        4,
        FPS,
      )
      const { sink, yielded } = fakeSink(100)
      const { target } = fakeTarget()

      await exportClipVideo({
        timeline,
        sink,
        target,
        composer: passthroughComposer,
        ...fakeCanvas(),
      })

      expect(yielded.length).toBeGreaterThan(0)
      expect(yielded.every((frame) => frame.closeCount === 1)).toBe(true)
    })

    it('fecha os quadros mesmo quando o compositor lança', async () => {
      const timeline = buildTimeline([{ start: 0, end: 1 }], 4, FPS)
      const { sink, yielded } = fakeSink(100)
      const { target } = fakeTarget()

      await expect(
        exportClipVideo({
          timeline,
          sink,
          target,
          composer: () => {
            throw new Error('compositor falhou')
          },
          ...fakeCanvas(),
        }),
      ).rejects.toThrow('compositor falhou')

      expect(yielded.length).toBeGreaterThan(0)
      expect(yielded.every((frame) => frame.closeCount === 1)).toBe(true)
    })

    it('aguarda cada escrita antes de decodificar o quadro seguinte (backpressure)', async () => {
      const timeline = buildTimeline([{ start: 0, end: 0.4 }], 4, FPS)
      const { sink } = fakeSink(100)
      const order: string[] = []
      let pending = 0
      const target: VideoFrameTarget = {
        add: async () => {
          pending++
          expect(pending).toBe(1)
          order.push('add')
          await Promise.resolve()
          pending--
        },
      }

      await exportClipVideo({
        timeline,
        sink,
        target,
        composer: () => {
          order.push('compose')
        },
        ...fakeCanvas(),
      })

      expect(order.slice(0, 4)).toEqual(['compose', 'add', 'compose', 'add'])
    })
  })

  describe('progresso e cancelamento (T122)', () => {
    it('reporta progresso monotônico de 0 a 1', async () => {
      const timeline = buildTimeline([{ start: 0, end: 0.4 }], 4, FPS)
      const { sink } = fakeSink(100)
      const { target } = fakeTarget()
      const progress: number[] = []

      await exportClipVideo({
        timeline,
        sink,
        target,
        composer: passthroughComposer,
        onProgress: (p) => progress.push(p),
        ...fakeCanvas(),
      })

      expect(progress[0]).toBe(0)
      expect(progress[progress.length - 1]).toBe(1)
      for (let i = 1; i < progress.length; i++) {
        expect(progress[i]!).toBeGreaterThanOrEqual(progress[i - 1]!)
      }
    })

    it('aborta com erro tipado Cancelado e não escreve mais quadros', async () => {
      const timeline = buildTimeline([{ start: 0, end: 1 }], 4, FPS)
      const { sink, yielded } = fakeSink(100)
      const { target, calls } = fakeTarget()
      const controller = new AbortController()

      const promise = exportClipVideo({
        timeline,
        sink,
        target,
        composer: () => {
          if (calls.length >= 3) controller.abort()
        },
        signal: controller.signal,
        ...fakeCanvas(),
      })

      await expect(promise).rejects.toMatchObject({ code: 'Cancelado' })
      expect(calls.length).toBeLessThan(25)
      // Cancelar não pode vazar quadros decodificados
      expect(yielded.every((frame) => frame.closeCount === 1)).toBe(true)
    })

    it('recusa antes de começar quando o sinal já veio abortado', async () => {
      const timeline = buildTimeline([{ start: 0, end: 1 }], 4, FPS)
      const { sink } = fakeSink(100)
      const { target, calls } = fakeTarget()

      await expect(
        exportClipVideo({
          timeline,
          sink,
          target,
          composer: passthroughComposer,
          signal: AbortSignal.abort(),
          ...fakeCanvas(),
        }),
      ).rejects.toMatchObject({ code: 'Cancelado' })

      expect(calls).toHaveLength(0)
    })
  })
})
