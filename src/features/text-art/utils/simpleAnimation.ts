import type { AnimationType } from '../hooks/useTextAnimation'
import type { OverlayAnimation } from '../../../types'

/**
 * T129c — Tradução entre a interface de animação e o modelo do store.
 *
 * O store guarda três fases independentes (`enter` / `loop` / `exit`), cada uma
 * com instante e duração próprios. A interface expõe um tipo só, porque é o que
 * o usuário quer declarar: "aparece de tal a tal segundo". Esta função é a
 * fronteira entre as duas formas — pura, e por isso testável sem montar nada.
 */

export interface SimpleAnimation {
  type: AnimationType
  /** Instante do vídeo em que a animação começa, em segundos. */
  start: number
  /** Instante em que termina; para `blink` não é usado. */
  end: number
  /** Duração de um ciclo de piscada, em segundos. */
  cycle: number
}

export const DEFAULT_SIMPLE_ANIMATION: SimpleAnimation = {
  type: 'none',
  start: 0,
  end: 3,
  cycle: 1,
}

/** Duração mínima de uma fase: zero faria `resolveAnimation` dividir por zero. */
const MIN_DURATION = 0.001

export function toOverlayAnimation(simple: SimpleAnimation): OverlayAnimation | undefined {
  const span = Math.max(MIN_DURATION, simple.end - simple.start)

  switch (simple.type) {
    case 'none':
      return undefined
    case 'fadeIn':
      // Invisível antes de `start`, opacidade cheia a partir de `end`
      return { enter: { type: 'fadeIn', startAt: simple.start, duration: span } }
    case 'fadeOut':
      // Visível até `start`, ausente a partir de `end`
      return { exit: { type: 'fadeOut', startAt: simple.start, duration: span } }
    case 'blink':
      return { loop: { type: 'blink', duration: Math.max(MIN_DURATION, simple.cycle) } }
  }
}

export function fromOverlayAnimation(animation?: OverlayAnimation): SimpleAnimation {
  if (!animation) return { ...DEFAULT_SIMPLE_ANIMATION }

  const { enter, loop, exit } = animation

  if (enter?.type === 'fadeIn') {
    return {
      ...DEFAULT_SIMPLE_ANIMATION,
      type: 'fadeIn',
      start: enter.startAt,
      end: enter.startAt + enter.duration,
    }
  }
  if (exit?.type === 'fadeOut') {
    return {
      ...DEFAULT_SIMPLE_ANIMATION,
      type: 'fadeOut',
      start: exit.startAt,
      end: exit.startAt + exit.duration,
    }
  }
  if (loop?.type === 'blink') {
    return { ...DEFAULT_SIMPLE_ANIMATION, type: 'blink', cycle: loop.duration }
  }

  // Combinação que a interface simples não representa (`typewriter`, por
  // exemplo): reporta "nenhuma" em vez de mentir sobre o que está guardado
  return { ...DEFAULT_SIMPLE_ANIMATION }
}
