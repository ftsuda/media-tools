import { drawOverlay } from './drawOverlay'
import { drawBlurredBg, frameDrawable, type BlurDrawable } from './drawBlurredBg'
import type { FrameComposer } from '../../../shared/export'
import type { Overlay } from '../../../types'

/**
 * T128 — Compositor do TextArt.
 *
 * Desenha o quadro da fonte e os overlays direto no canvas de saída. O canvas
 * de pré-visualização não entra no caminho: com ele saíam para o arquivo o
 * `blur(24px)` por quadro, a caixa de seleção e todo o jank da main thread
 * (D05).
 *
 * Os overlays são desenhados no **tempo da fonte** — o instante do vídeo que
 * alimenta aquele quadro —, nunca em `performance.now()`. É o que faz a
 * animação exportada coincidir com a pré-visualizada, independentemente de
 * quanto tempo de parede a exportação levou.
 */

export interface OverlayComposerOptions {
  /**
   * Overlays a desenhar. Aceita função para que a exportação leia o estado
   * corrente do store sem que o compositor precise ser recriado.
   */
  overlays: Overlay[] | (() => Overlay[])
  /** Modo vertical 9:16 com fundo borrado. */
  blurredBgMode?: boolean
  /** Fonte a desenhar quando não há vídeo (imagem estática, T129). */
  still?: BlurDrawable | null
  /**
   * Espaço de coordenadas em que os overlays foram posicionados — o canvas de
   * edição. Quando a saída tem outra resolução, o compositor escala o desenho
   * dos overlays para esse espaço; sem isso, exportar em 480p deixaria os
   * textos no tamanho de 1080p e fora do lugar (T153).
   *
   * Ausente, assume que a saída É o espaço de edição.
   */
  designSize?: { width: number; height: number } | null
}

export function createOverlayComposer(options: OverlayComposerOptions): FrameComposer {
  const { overlays, blurredBgMode = false, still = null, designSize = null } = options
  const readOverlays = typeof overlays === 'function' ? overlays : () => overlays

  return (frame, { ctx, width, height, sourceTime }) => {
    ctx.clearRect(0, 0, width, height)

    const source: BlurDrawable | null = frame ? frameDrawable(frame) : still
    if (source) {
      if (blurredBgMode) {
        drawBlurredBg(ctx, source, width, height)
      } else {
        source.draw(ctx, 0, 0, width, height)
      }
    }

    // O fundo já é desenhado nas dimensões da saída; só os overlays têm
    // coordenadas próprias e precisam da escala
    const scaleX = designSize && designSize.width > 0 ? width / designSize.width : 1
    const scaleY = designSize && designSize.height > 0 ? height / designSize.height : 1
    const scaled = scaleX !== 1 || scaleY !== 1

    if (scaled) {
      ctx.save()
      ctx.scale(scaleX, scaleY)
    }
    for (const overlay of readOverlays()) {
      drawOverlay(ctx, overlay, sourceTime)
    }
    if (scaled) ctx.restore()
  }
}
