import { buildTimeline, effectiveSegments } from '../../../shared/export'
import type { Segment } from '../../../types'

/**
 * T129b — Relógio da pré-visualização de imagem estática.
 *
 * Antes o tempo passado a `drawOverlay` era `performance.now() / 1000`: um
 * contador que só cresce, desde o carregamento da página. A animação
 * pré-visualizada nunca correspondia à exportada, porque a exportada percorre
 * os trechos declarados. Aqui a pré-visualização passa a percorrer os mesmos
 * trechos, em laço.
 */

/** Resolução do mapeamento, em quadros por segundo — 1 ms é bem menor que um quadro. */
const PREVIEW_FPS = 1000

/**
 * Instante da fonte que a pré-visualização deve mostrar depois de `elapsed`
 * segundos de reprodução, dado o trecho declarado.
 */
export function stillPreviewTime(
  elapsed: number,
  segments: Segment[],
  duration: number,
): number {
  const timeline = buildTimeline(effectiveSegments(segments, duration), duration, PREVIEW_FPS)
  if (timeline.totalFrames === 0) return 0

  const total = timeline.duration
  // Módulo protegido contra `elapsed` negativo
  const u = ((elapsed % total) + total) % total
  const frame = Math.min(Math.floor(u * PREVIEW_FPS), timeline.totalFrames - 1)
  return timeline.sourceTimeAt(frame) ?? 0
}
