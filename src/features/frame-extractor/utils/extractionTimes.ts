import type { Segment } from '../../../types'

/**
 * T165 — Instantes da extração automática.
 *
 * Com trechos marcados, eles **são** a linha de tempo: os quadros saem
 * distribuídos pelo tempo marcado, e o que está fora nunca é visitado. Sem
 * trecho nenhum, vale o vídeo inteiro — que é o mesmo cálculo com um trecho só,
 * de 0 à duração.
 *
 * `startPct`/`endPct` passam a valer sobre essa linha de tempo, e não sobre o
 * arquivo: "dos 20% aos 80%" quer dizer do que será extraído. É a mesma leitura
 * que a exportação faz dos trechos (DT-017) — a saída é a concatenação deles, e
 * não o arquivo com buracos.
 *
 * `count` é o total de quadros, não por trecho: dois trechos e 10 quadros dão
 * 10 quadros ao todo, repartidos na proporção da duração de cada um.
 */

export interface ExtractionRange {
  /** Total de quadros a extrair. */
  count: number
  /** Início e fim, em porcentagem da linha de tempo (0–100). */
  startPct: number
  endPct: number
}

/** Converte um instante da linha de tempo concatenada no instante da fonte. */
function sourceTimeAt(spans: Segment[], offset: number): number {
  let remaining = offset
  for (const span of spans) {
    const length = span.end - span.start
    if (remaining <= length) return span.start + remaining
    remaining -= length
  }
  // Offset além do fim (arredondamento em `endPct: 100`): último instante útil
  const last = spans[spans.length - 1]!
  return last.end
}

export function extractionTimes(
  segments: Segment[],
  duration: number,
  { count, startPct, endPct }: ExtractionRange,
): number[] {
  if (count <= 0) return []

  const marked = segments.filter((s) => s.end > s.start)
  const spans: Segment[] =
    marked.length > 0 ? marked : duration > 0 ? [{ start: 0, end: duration }] : []
  if (spans.length === 0) return []

  const total = spans.reduce((sum, s) => sum + (s.end - s.start), 0)
  const from = (total * startPct) / 100
  const to = (total * endPct) / 100

  if (count === 1) return [sourceTimeAt(spans, from)]

  const step = (to - from) / (count - 1)
  return Array.from({ length: count }, (_, i) => sourceTimeAt(spans, from + step * i))
}
