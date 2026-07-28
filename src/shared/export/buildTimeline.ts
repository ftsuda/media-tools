import type { Segment } from '../../types'
import { normalizeSegments } from '../utils/normalizeSegments'

/**
 * T116 — Linha de tempo da exportação (DT-017, D10).
 *
 * Traduz a lista de trechos marcados pelo usuário — que pode vir fora de
 * ordem, com sobreposições, invertida ou além da duração do vídeo — em uma
 * sequência limpa de trechos e no total de quadros da saída.
 *
 * Função pura: nenhuma dependência de WebCodecs, do DOM ou de React.
 */

export interface TimelineChunk {
  /** Instante inicial na FONTE, em segundos. */
  start: number
  /** Instante final na FONTE, em segundos. */
  end: number
  /** Quantos quadros este trecho contribui para a saída. */
  frames: number
  /**
   * Índice do primeiro quadro deste trecho na SAÍDA. A numeração é contínua
   * entre trechos — é o que faz a emenda desaparecer do arquivo (DT-017).
   */
  firstFrame: number
}

export interface Timeline {
  chunks: TimelineChunk[]
  /** Soma dos quadros de todos os trechos. */
  totalFrames: number
  /** Duração da saída, em segundos: `totalFrames / fps`. */
  duration: number
  fps: number
  /**
   * Instante da FONTE que alimenta um quadro da SAÍDA.
   * Devolve `null` para índices fora da linha de tempo.
   */
  sourceTimeAt(frame: number): number | null
}

export function buildTimeline(segments: Segment[], duration: number, fps: number): Timeline {
  const usableFps = Number.isFinite(fps) && fps > 0 ? fps : 0

  // Desinversão, corte na duração, ordenação e fusão são a mesma regra que a
  // lista na tela aplica ao adicionar (T139) — uma definição só
  const merged = normalizeSegments(segments, duration)

  const chunks: TimelineChunk[] = []
  let firstFrame = 0
  for (const segment of merged) {
    const frames = usableFps > 0 ? Math.round((segment.end - segment.start) * usableFps) : 0
    // Trecho menor que meio quadro não tem o que exportar
    if (frames < 1) continue
    chunks.push({ start: segment.start, end: segment.end, frames, firstFrame })
    firstFrame += frames
  }

  const totalFrames = firstFrame

  return {
    chunks,
    totalFrames,
    duration: usableFps > 0 ? totalFrames / usableFps : 0,
    fps: usableFps,
    sourceTimeAt(frame: number): number | null {
      if (!Number.isInteger(frame) || frame < 0 || frame >= totalFrames) return null
      for (const chunk of chunks) {
        if (frame < chunk.firstFrame + chunk.frames) {
          return chunk.start + (frame - chunk.firstFrame) / usableFps
        }
      }
      return null
    },
  }
}
