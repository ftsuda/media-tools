import type { Segment } from '../../../types'

/**
 * Gera os instantes de captura para exportar segmentos como GIF:
 * amostras a 1/fps de segundo dentro de cada segmento, na ordem dos segmentos.
 * O fim de cada segmento é sempre incluído para não cortar o movimento final.
 */
export function collectSegmentTimes(segments: Segment[], fps: number): number[] {
  if (fps <= 0) return []
  const step = 1 / fps
  const times: number[] = []

  for (const seg of segments) {
    if (seg.end <= seg.start) continue
    for (let t = seg.start; t < seg.end; t += step) {
      times.push(t)
    }
    const last = times[times.length - 1]
    if (last === undefined || seg.end - last > 1e-9) {
      times.push(seg.end)
    }
  }

  return times
}
