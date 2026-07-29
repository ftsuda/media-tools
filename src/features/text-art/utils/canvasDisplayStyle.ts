import type { CSSProperties } from 'react'

/**
 * T155 — Tamanho de exibição do canvas de edição.
 *
 * O canvas usava `max-width: 100%` com `max-height: 100%`, e `max-*` só sabe
 * **encolher**: uma mídia menor que a coluna ficava no tamanho do arquivo, com
 * o resto da largura sobrando ao lado — e, como a superfície esticava para toda
 * a altura, os controles iam parar no rodapé da janela com um vazio no meio.
 *
 * Com zoom 1 a largura passa a ser `min(100%, altura-máxima × proporção)`:
 * ocupa a coluna inteira, e o segundo termo é o que impede a altura de estourar
 * quando a mídia é larga. `height: auto` mantém a proporção — o navegador a
 * deriva da resolução do bitmap, então não há como distorcer.
 *
 * A resolução do canvas (e portanto a da exportação) não muda: isto é só o
 * tamanho na tela.
 */

export interface CanvasDisplayOptions {
  /** Proporção intrínseca (largura/altura do bitmap); 0 quando ainda não se sabe. */
  aspect: number
  /** Tamanho exibido com zoom 1 — a base do zoom. */
  fit: { w: number; h: number }
  zoom: number
  /** Altura máxima com zoom 1, em unidade CSS. */
  maxHeight: string
}

export function canvasDisplayStyle({
  aspect,
  fit,
  zoom,
  maxHeight,
}: CanvasDisplayOptions): CSSProperties {
  // Ampliar parte do que está na tela, não da resolução do arquivo: por isso o
  // zoom multiplica o tamanho EXIBIDO, e quem rola é a superfície
  if (zoom !== 1 && fit.w > 0) {
    return { width: fit.w * zoom, height: fit.h * zoom, cursor: 'crosshair' }
  }
  // Sem a proporção ainda medida, resta o comportamento antigo: só encolher
  if (aspect <= 0) {
    return { maxWidth: '100%', maxHeight, cursor: 'crosshair' }
  }
  return {
    width: `min(100%, calc(${maxHeight} * ${aspect}))`,
    height: 'auto',
    cursor: 'crosshair',
  }
}
