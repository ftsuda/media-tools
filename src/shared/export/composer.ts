import type { DrawableFrame } from './types'

/**
 * T117 — Contrato de composição de quadro.
 *
 * O exportador não sabe o que cada ferramenta desenha: entrega o quadro
 * decodificado e o canvas de saída, e o compositor decide. O Frame Extractor
 * usa `passthroughComposer` (cópia); o TextArt usará `overlayComposer` (T128),
 * que desenha os overlays no tempo da FONTE — não em `performance.now()`.
 */

export type { DrawableFrame }

export interface FrameContext {
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
  /** Largura do canvas de saída. */
  width: number
  /** Altura do canvas de saída. */
  height: number
  /** Instante correspondente na FONTE, em segundos (DT-017). */
  sourceTime: number
  /** Instante na SAÍDA, em segundos — contínuo entre trechos. */
  outputTime: number
  /** Índice do quadro na saída, a partir de 0. */
  frameIndex: number
}

/**
 * Desenha um quadro no canvas de saída. Recebe `null` quando não há vídeo de
 * origem (TextArt sobre imagem estática, T129).
 *
 * O compositor NÃO fecha o quadro: quem decodificou é quem libera (T119).
 */
export type FrameComposer = (
  frame: DrawableFrame | null,
  context: FrameContext,
) => void | Promise<void>

export interface Dimensions {
  width: number
  height: number
}

/** Codificadores de vídeo exigem dimensões pares. */
export function evenDimension(value: number): number {
  if (!Number.isFinite(value)) return 2
  return Math.max(2, Math.round(value / 2) * 2)
}

/**
 * Resolução de saída a partir da resolução nativa e de uma altura alvo
 * opcional. Sem altura alvo, a resolução nativa é respeitada exatamente —
 * não existe mais piso de 240 px (D12).
 */
export function resolveOutputSize(
  natural: Dimensions,
  targetHeight?: number | null,
): Dimensions {
  if (!targetHeight || !Number.isFinite(targetHeight) || natural.height <= 0) {
    return { width: evenDimension(natural.width), height: evenDimension(natural.height) }
  }
  const scale = targetHeight / natural.height
  return {
    width: evenDimension(natural.width * scale),
    height: evenDimension(targetHeight),
  }
}

/**
 * Cópia do quadro para o canvas de saída, com redimensionamento implícito.
 *
 * Sem quadro, o canvas fica **como está** — o quadro anterior é repetido. Antes
 * daqui saía um `clearRect`, e um canvas limpo é codificado como preto: bastava
 * a fonte não ter quadro para um instante pedido (a cauda de um trecho que
 * passa do fim do vídeo) para a saída ganhar segundos de tela preta. Repetir o
 * último quadro é o pior caso aceitável; pintar preto não é.
 */
export const passthroughComposer: FrameComposer = (frame, { ctx, width, height }) => {
  if (!frame) return
  frame.draw(ctx, 0, 0, width, height)
}
