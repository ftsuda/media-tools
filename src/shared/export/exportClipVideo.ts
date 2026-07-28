import type { Timeline } from './buildTimeline'
import type { FrameComposer } from './composer'
import {
  ExportError,
  type DrawableFrame,
  type ProgressCallback,
  type VideoFrameTarget,
  type VideoSampleStream,
} from './types'

/**
 * T118/T119/T122 — Escrita da faixa de vídeo (DT-017).
 *
 * O laço é governado pela SAÍDA, não pela fonte: para cada quadro de saída,
 * o instante correspondente na fonte é calculado e o quadro decodificado que
 * cobre esse instante é desenhado. Daí vêm, por construção:
 *
 * - cadência constante — o passo é sempre `1/fps` (D03, D04);
 * - corte exato — o limite é o índice do quadro, não um evento `timeupdate` (D02);
 * - emenda invisível — a numeração de saída não é interrompida entre trechos (D01).
 *
 * Nenhum quadro é guardado além do necessário: no máximo dois vivem ao mesmo
 * tempo (o desenhado e o seguinte), e `close()` roda em `finally` (T119).
 */

/**
 * Folga ao comparar distâncias, em segundos. Absorve ruído de ponto flutuante
 * (da ordem de 1e-17): num empate exato entre dois quadros, `0.1 - 0.08` sai
 * maior que `0.12 - 0.1`, e sem a folga o desempate cairia para o lado errado.
 * 1 µs está muito abaixo de qualquer duração real de quadro.
 */
const EPSILON = 1e-6

/**
 * Distância de `sourceTime` até o instante de um quadro. `Infinity` quando não
 * há quadro — assim o primeiro que chegar é sempre aceito.
 */
function distanceTo(frame: DrawableFrame | null, sourceTime: number): number {
  return frame ? Math.abs(sourceTime - frame.timestamp) : Infinity
}

export interface ExportClipVideoOptions {
  timeline: Timeline
  /** Fonte de quadros; `null` para imagem estática (TextArt, T129). */
  sink: VideoSampleStream | null
  target: VideoFrameTarget
  composer: FrameComposer
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
  width: number
  height: number
  onProgress?: ProgressCallback
  signal?: AbortSignal
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new ExportError('Cancelado', 'A exportação foi cancelada.')
  }
}

/** @returns quantos quadros foram escritos. */
export async function exportClipVideo(options: ExportClipVideoOptions): Promise<number> {
  const { timeline, sink, target, composer, ctx, width, height, onProgress, signal } = options

  throwIfAborted(signal)
  onProgress?.(0)

  const { totalFrames, fps } = timeline
  if (totalFrames === 0) {
    onProgress?.(1)
    return 0
  }

  const step = 1 / fps
  let written = 0

  for (const chunk of timeline.chunks) {
    // `samples(início, fim)` já recua sozinha até o keyframe anterior — não há
    // lógica de seek aqui (DT-016)
    const iterator = sink ? sink.samples(chunk.start, chunk.end)[Symbol.asyncIterator]() : null
    let current: DrawableFrame | null = null
    let ahead: DrawableFrame | null = null

    try {
      for (let i = 0; i < chunk.frames; i++) {
        throwIfAborted(signal)

        const sourceTime = chunk.start + i * step

        // Avança na fonte até o quadro MAIS PRÓXIMO do instante pedido.
        //
        // Antes o critério era "o último quadro cujo início não passou do
        // instante", que descreve o que estaria na tela — mas só funciona
        // quando as duas grades de tempo coincidem. Não coincidem: o contêiner
        // guarda os instantes da fonte arredondados (o WebM, em milissegundos
        // inteiros), enquanto `sourceTime` avança em passos de `1/fps` exatos.
        // Com fps fracionário — 29,97, a taxa de praticamente todo vídeo de
        // câmera — as duas grades se descolam por frações de milissegundo, e
        // um `sourceTime` que caía um triz antes do quadro certo repetia o
        // anterior e descartava aquele. Medido: um terço dos quadros duplicado
        // e outro terço perdido, o que se vê como trepidação.
        //
        // Empate fica com o quadro anterior — é o que está na tela no
        // instante pedido, e é o que mantém o corte exato nas bordas do trecho.
        while (iterator) {
          if (!ahead) {
            const result = await iterator.next()
            if (result.done) break
            ahead = result.value
          }
          if (distanceTo(ahead, sourceTime) >= distanceTo(current, sourceTime) - EPSILON) break
          current?.close()
          current = ahead
          ahead = null
        }

        const frameIndex = chunk.firstFrame + i
        const outputTime = frameIndex * step

        await composer(current, {
          ctx,
          width,
          height,
          sourceTime,
          outputTime,
          frameIndex,
        })

        // Esperar o `add` é o backpressure: sem isso a fila do codificador
        // cresce sem limite e um vídeo longo estoura a memória
        await target.add(outputTime, step)

        written++
        onProgress?.(written / totalFrames)
      }
    } finally {
      current?.close()
      ahead?.close()
      await iterator?.return?.(undefined)
    }
  }

  return written
}
