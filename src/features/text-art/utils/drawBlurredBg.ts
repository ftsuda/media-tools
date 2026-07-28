import type { Canvas2DContext } from '../../../types'
import type { DrawableFrame } from '../../../shared/export'

/**
 * Fundo vertical 9:16 borrado — uma implementação só, usada pela
 * pré-visualização e pela exportação (T128).
 *
 * A pré-visualização tem um `<video>`/`<img>` para desenhar; a exportação tem
 * um `VideoSample` decodificado, que não é um `CanvasImageSource`. O que os
 * dois têm em comum é "sei me desenhar num retângulo", e é só isso que esta
 * função pede.
 */
export interface BlurDrawable {
  width: number
  height: number
  draw(ctx: Canvas2DContext, dx: number, dy: number, dw: number, dh: number): void
}

/** Adaptador para a pré-visualização: `<video>` ou `<img>` já carregado. */
export function mediaDrawable(
  media: HTMLImageElement | HTMLVideoElement,
): BlurDrawable {
  const width = 'videoWidth' in media ? media.videoWidth : media.naturalWidth
  const height = 'videoHeight' in media ? media.videoHeight : media.naturalHeight
  return {
    width,
    height,
    draw: (ctx, dx, dy, dw, dh) => {
      ctx.drawImage(media as CanvasImageSource, dx, dy, dw, dh)
    },
  }
}

/** Adaptador para a exportação: quadro decodificado pelo `VideoSampleSink`. */
export function frameDrawable(frame: DrawableFrame): BlurDrawable {
  return {
    width: frame.displayWidth,
    height: frame.displayHeight,
    draw: (ctx, dx, dy, dw, dh) => frame.draw(ctx, dx, dy, dw, dh),
  }
}

/**
 * Dimensões do canvas 9:16: o lado maior da mídia vira a altura, e a largura é
 * forçada à proporção exata.
 */
export function portraitSize(width: number, height: number): { width: number; height: number } {
  const targetHeight = Math.max(width, height)
  return { width: Math.round((targetHeight * 9) / 16), height: targetHeight }
}

/**
 * Desenha fundo borrado preenchendo o retângulo, véu escuro para contraste e a
 * mídia centralizada por inteiro em cima.
 */
export function drawBlurredBg(
  ctx: Canvas2DContext,
  source: BlurDrawable,
  width: number,
  height: number,
): void {
  const { width: mW, height: mH } = source
  if (mW === 0 || mH === 0) return

  // Fundo: preenche o canvas inteiro (cover), borrado
  const bgScale = Math.max(width / mW, height / mH)
  const bgW = mW * bgScale
  const bgH = mH * bgScale

  ctx.save()
  ctx.filter = 'blur(24px)'
  source.draw(ctx, (width - bgW) / 2, (height - bgH) / 2, bgW, bgH)
  ctx.restore()

  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.4)'
  ctx.fillRect(0, 0, width, height)
  ctx.restore()

  // Primeiro plano: cabe inteiro (contain), centralizado
  const fgScale = Math.min(width / mW, height / mH)
  const fgW = mW * fgScale
  const fgH = mH * fgScale
  source.draw(ctx, (width - fgW) / 2, (height - fgH) / 2, fgW, fgH)
}
