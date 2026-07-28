import type { Segment } from '../../types'

/**
 * Normalização de trechos (D10).
 *
 * Regra única, usada em dois lugares: pelo `segmentsSlice` no momento em que o
 * usuário adiciona um trecho, e por `buildTimeline` ao montar a exportação.
 * Antes só a exportação normalizava, e a lista na tela mostrava uma coisa
 * enquanto o arquivo saía com outra — dois trechos sobrepostos apareciam
 * separados e eram exportados fundidos.
 *
 * O que faz, nesta ordem:
 * 1. descarta instantes não finitos;
 * 2. desinverte o trecho marcado de trás para frente;
 * 3. limita a `[0, duration]` — só quando a duração é conhecida, para que uma
 *    fonte ainda sem metadados não vire trecho vazio;
 * 4. descarta o que sobrou degenerado (fim ≤ início);
 * 5. ordena por início;
 * 6. funde sobreposições E adjacências: `[0,1]` + `[1,2]` viram `[0,2]`, porque
 *    na saída não haveria emenda entre eles.
 */
export function normalizeSegments(segments: Segment[], duration?: number): Segment[] {
  const limited = Number.isFinite(duration) && (duration as number) > 0 ? (duration as number) : null

  const normalized: Segment[] = []
  for (const segment of segments) {
    const { start, end } = segment
    if (!Number.isFinite(start) || !Number.isFinite(end)) continue

    let from = Math.min(start, end)
    let to = Math.max(start, end)

    from = Math.max(0, from)
    if (limited !== null) {
      from = Math.min(from, limited)
      to = Math.min(to, limited)
    }

    if (to <= from) continue
    normalized.push({ start: from, end: to })
  }

  normalized.sort((a, b) => a.start - b.start)

  const merged: Segment[] = []
  for (const segment of normalized) {
    const last = merged[merged.length - 1]
    if (last && segment.start <= last.end) {
      last.end = Math.max(last.end, segment.end)
    } else {
      merged.push({ ...segment })
    }
  }

  return merged
}
