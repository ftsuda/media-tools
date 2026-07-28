import type { Segment } from '../../types'

/**
 * Trechos que a exportação realmente usa.
 *
 * Sem nenhum trecho marcado, vale a mídia inteira — é o comportamento que o
 * TextArt sempre teve ao gravar sem marcar nada, preservado agora que a
 * duração passa a vir dos instantes declarados (DT-017). Sem duração conhecida
 * não há o que assumir, e a lista sai vazia: `exportClip` recusa com
 * `TrechoVazio` em vez de gerar um arquivo de tamanho arbitrário.
 */
export function effectiveSegments(segments: Segment[], duration: number): Segment[] {
  if (segments.length > 0) return segments
  if (!Number.isFinite(duration) || duration <= 0) return []
  return [{ start: 0, end: duration }]
}
