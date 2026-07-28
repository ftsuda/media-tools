import type { Timeline } from './buildTimeline'
import {
  ExportError,
  type AudioBufferStream,
  type AudioBufferTarget,
} from './types'

/**
 * T120 — Escrita da faixa de áudio (D11).
 *
 * O áudio é recortado nos MESMOS limites do vídeo e concatenado sem intervalo:
 * a duração de cada trecho vem do número de quadros já decidido pela linha de
 * tempo, não de uma leitura independente do relógio. É isso que impede a
 * defasagem que se acumulava a cada emenda no caminho antigo — lá, vídeo e
 * áudio vinham de streams diferentes, cada um com seu tempo.
 *
 * Se a fonte acabar antes do fim do trecho, a diferença é completada com
 * silêncio: áudio mais curto que o vídeo deslocaria tudo o que vem depois.
 */

export interface AudioBufferInit {
  length: number
  sampleRate: number
  numberOfChannels: number
}

export interface ExportClipAudioOptions {
  timeline: Timeline
  sink: AudioBufferStream
  target: AudioBufferTarget
  sampleRate: number
  numberOfChannels: number
  /** Injetável para teste: o jsdom não tem Web Audio. */
  createBuffer?: (init: AudioBufferInit) => AudioBuffer
  signal?: AbortSignal
}

function defaultCreateBuffer(init: AudioBufferInit): AudioBuffer {
  return new AudioBuffer(init)
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new ExportError('Cancelado', 'A exportação foi cancelada.')
  }
}

function sliceBuffer(
  source: AudioBuffer,
  offset: number,
  length: number,
  createBuffer: (init: AudioBufferInit) => AudioBuffer,
): AudioBuffer {
  const slice = createBuffer({
    length,
    sampleRate: source.sampleRate,
    numberOfChannels: source.numberOfChannels,
  })
  for (let channel = 0; channel < source.numberOfChannels; channel++) {
    slice
      .getChannelData(channel)
      .set(source.getChannelData(channel).subarray(offset, offset + length))
  }
  return slice
}

/** @returns quantas amostras (por canal) foram escritas. */
export async function exportClipAudio(options: ExportClipAudioOptions): Promise<number> {
  const {
    timeline,
    sink,
    target,
    sampleRate,
    numberOfChannels,
    createBuffer = defaultCreateBuffer,
    signal,
  } = options

  throwIfAborted(signal)

  let written = 0

  for (const chunk of timeline.chunks) {
    // O fim vem do número de quadros, e não de `chunk.end`: o áudio tem de
    // durar exatamente o que o vídeo dura
    const start = chunk.start
    const end = chunk.start + chunk.frames / timeline.fps
    const expected = Math.round((end - start) * sampleRate)
    let emitted = 0

    for await (const wrapped of sink.buffers(start, end)) {
      throwIfAborted(signal)
      if (emitted >= expected) break

      const from = Math.max(wrapped.timestamp, start)
      const to = Math.min(wrapped.timestamp + wrapped.duration, end)
      if (to <= from) continue

      const offset = Math.round((from - wrapped.timestamp) * sampleRate)
      const length = Math.min(
        Math.round((to - from) * sampleRate),
        wrapped.buffer.length - offset,
        expected - emitted,
      )
      if (length <= 0) continue

      const piece =
        offset === 0 && length === wrapped.buffer.length
          ? wrapped.buffer
          : sliceBuffer(wrapped.buffer, offset, length, createBuffer)

      await target.add(piece)
      emitted += length
    }

    if (emitted < expected) {
      throwIfAborted(signal)
      await target.add(
        createBuffer({ length: expected - emitted, sampleRate, numberOfChannels }),
      )
      emitted = expected
    }

    written += emitted
  }

  return written
}
