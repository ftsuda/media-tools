import { describe, it, expect, vi } from 'vitest'
import { exportClipAudio } from './exportClipAudio'
import { buildTimeline } from './buildTimeline'
import type { AudioBufferStream, AudioBufferTarget, WrappedAudio } from './types'

const FPS = 25
const RATE = 100 // amostras por segundo: um quadro de 25 fps = 4 amostras

/** AudioBuffer falso: o jsdom não tem Web Audio. */
function fakeBuffer(length: number, fill: (i: number) => number, channels = 1): AudioBuffer {
  const data = Array.from({ length: channels }, () =>
    Float32Array.from({ length }, (_, i) => fill(i)),
  )
  return {
    length,
    sampleRate: RATE,
    numberOfChannels: channels,
    duration: length / RATE,
    getChannelData: (channel: number) => data[channel]!,
  } as unknown as AudioBuffer
}

function createBuffer(init: {
  length: number
  sampleRate: number
  numberOfChannels: number
}): AudioBuffer {
  return fakeBuffer(init.length, () => 0, init.numberOfChannels)
}

/**
 * Fonte falsa com a semântica de `AudioBufferSink.buffers`: blocos contíguos
 * de 0,1 s, e o primeiro entregue é o que CONTÉM o instante inicial.
 */
function fakeSink(totalSeconds = 4, blockSeconds = 0.1) {
  const blockLength = Math.round(blockSeconds * RATE)
  const blocks = Math.round(totalSeconds / blockSeconds)

  const sink: AudioBufferStream = {
    async *buffers(start: number, end: number) {
      for (let b = 0; b < blocks; b++) {
        const timestamp = b * blockSeconds
        if (timestamp + blockSeconds <= start) continue
        if (timestamp >= end) break
        const offset = b * blockLength
        const wrapped: WrappedAudio = {
          // A amostra n vale n: dá para conferir de onde cada trecho veio
          buffer: fakeBuffer(blockLength, (i) => offset + i),
          timestamp,
          duration: blockSeconds,
        }
        yield wrapped
      }
    },
  }

  return { sink, blockLength }
}

function fakeTarget() {
  const added: AudioBuffer[] = []
  const target: AudioBufferTarget = {
    add: async (buffer) => {
      added.push(buffer)
    },
  }
  const samples = () => added.reduce((total, buffer) => total + buffer.length, 0)
  const values = () =>
    added.flatMap((buffer) => Array.from(buffer.getChannelData(0)))
  return { target, added, samples, values }
}

const base = { sampleRate: RATE, numberOfChannels: 1, createBuffer }

describe('exportClipAudio', () => {
  it('escreve exatamente a duração da linha de tempo em amostras', async () => {
    const timeline = buildTimeline([{ start: 0, end: 1 }], 4, FPS)
    const { sink } = fakeSink()
    const { target, samples } = fakeTarget()

    const written = await exportClipAudio({ timeline, sink, target, ...base })

    expect(written).toBe(RATE) // 1 s
    expect(samples()).toBe(RATE)
    expect(written).toBe(Math.round(timeline.duration * RATE))
  })

  it('soma os trechos sem intervalo entre eles (D11)', async () => {
    const timeline = buildTimeline(
      [
        { start: 0, end: 0.4 },
        { start: 2, end: 2.4 },
      ],
      4,
      FPS,
    )
    const { sink } = fakeSink()
    const { target, values } = fakeTarget()

    const written = await exportClipAudio({ timeline, sink, target, ...base })

    expect(written).toBe(80)
    const emitted = values()
    // O áudio do segundo trecho encosta no do primeiro: amostra 40 da saída é
    // a amostra 200 da fonte (2 s × 100 Hz), sem silêncio no meio
    expect(emitted[39]).toBe(39)
    expect(emitted[40]).toBe(200)
  })

  it('recorta o primeiro bloco quando o trecho começa no meio dele', async () => {
    const timeline = buildTimeline([{ start: 0.36, end: 0.6 }], 4, FPS)
    const { sink } = fakeSink()
    const { target, values } = fakeTarget()

    await exportClipAudio({ timeline, sink, target, ...base })

    // 0,36 s × 100 Hz = amostra 36, ainda dentro do bloco que começa em 0,3 s
    expect(values()[0]).toBe(36)
  })

  it('recorta o último bloco no fim do trecho', async () => {
    const timeline = buildTimeline([{ start: 0, end: 0.24 }], 4, FPS)
    const { sink } = fakeSink()
    const { target, values, samples } = fakeTarget()

    await exportClipAudio({ timeline, sink, target, ...base })

    expect(samples()).toBe(24)
    expect(values()[23]).toBe(23)
  })

  it('repassa blocos inteiros sem copiar', async () => {
    const timeline = buildTimeline([{ start: 0, end: 0.2 }], 4, FPS)
    const { sink } = fakeSink()
    const { target, added } = fakeTarget()

    await exportClipAudio({ timeline, sink, target, ...base })

    // Dois blocos de 0,1 s, ambos inteiramente dentro do trecho
    expect(added).toHaveLength(2)
    expect(added.every((buffer) => buffer.length === 10)).toBe(true)
  })

  it('completa com silêncio quando a fonte acaba antes do fim do trecho', async () => {
    const timeline = buildTimeline([{ start: 0, end: 1 }], 4, FPS)
    // Fonte com apenas 0,5 s de áudio para 1 s de vídeo
    const { sink } = fakeSink(0.5)
    const { target, samples, values } = fakeTarget()

    const written = await exportClipAudio({ timeline, sink, target, ...base })

    expect(written).toBe(RATE)
    expect(samples()).toBe(RATE)
    // A cauda é silêncio: sem isso o áudio ficaria mais curto que o vídeo
    expect(values().slice(50).every((value) => value === 0)).toBe(true)
  })

  it('não escreve nada para linha de tempo vazia', async () => {
    const timeline = buildTimeline([], 4, FPS)
    const { sink } = fakeSink()
    const { target, added } = fakeTarget()

    const written = await exportClipAudio({ timeline, sink, target, ...base })

    expect(written).toBe(0)
    expect(added).toHaveLength(0)
  })

  it('preserva todos os canais ao recortar', async () => {
    const timeline = buildTimeline([{ start: 0.36, end: 0.6 }], 4, FPS)
    const sink: AudioBufferStream = {
      async *buffers() {
        yield {
          buffer: fakeBuffer(100, (i) => i, 2),
          timestamp: 0,
          duration: 1,
        }
      },
    }
    const { target, added } = fakeTarget()

    await exportClipAudio({ timeline, sink, target, ...base, numberOfChannels: 2 })

    expect(added[0]!.numberOfChannels).toBe(2)
    expect(added[0]!.getChannelData(1)[0]).toBe(36)
  })

  it('aborta com erro tipado Cancelado', async () => {
    const timeline = buildTimeline([{ start: 0, end: 1 }], 4, FPS)
    const { sink } = fakeSink()
    const controller = new AbortController()
    const target: AudioBufferTarget = {
      add: vi.fn(async () => {
        controller.abort()
      }),
    }

    await expect(
      exportClipAudio({ timeline, sink, target, ...base, signal: controller.signal }),
    ).rejects.toMatchObject({ code: 'Cancelado' })
  })
})
