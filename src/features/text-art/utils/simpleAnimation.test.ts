import { describe, it, expect } from 'vitest'
import {
  toOverlayAnimation,
  fromOverlayAnimation,
  DEFAULT_SIMPLE_ANIMATION,
} from './simpleAnimation'

// T129c — a interface simples e o modelo de três fases do store precisam
// dizer a mesma coisa nas duas direções.

describe('toOverlayAnimation', () => {
  it('"nenhuma" apaga a animação do overlay', () => {
    expect(toOverlayAnimation({ ...DEFAULT_SIMPLE_ANIMATION, type: 'none' })).toBeUndefined()
  })

  it('"aparecer" vira uma fase de entrada com início e duração', () => {
    const animation = toOverlayAnimation({ type: 'fadeIn', start: 1, end: 2.5, cycle: 1 })
    expect(animation).toEqual({ enter: { type: 'fadeIn', startAt: 1, duration: 1.5 } })
  })

  it('"desaparecer" vira uma fase de saída', () => {
    const animation = toOverlayAnimation({ type: 'fadeOut', start: 4, end: 5, cycle: 1 })
    expect(animation).toEqual({ exit: { type: 'fadeOut', startAt: 4, duration: 1 } })
  })

  it('"piscante" vira laço com a duração do ciclo, ignorando início e fim', () => {
    const animation = toOverlayAnimation({ type: 'blink', start: 9, end: 99, cycle: 0.4 })
    expect(animation).toEqual({ loop: { type: 'blink', duration: 0.4 } })
  })

  it('nunca gera duração zero, que faria a resolução dividir por zero', () => {
    const animation = toOverlayAnimation({ type: 'fadeIn', start: 2, end: 2, cycle: 1 })
    expect(animation!.enter!.duration).toBeGreaterThan(0)

    const blink = toOverlayAnimation({ type: 'blink', start: 0, end: 0, cycle: 0 })
    expect(blink!.loop!.duration).toBeGreaterThan(0)
  })

  it('fim antes do início não gera duração negativa', () => {
    const animation = toOverlayAnimation({ type: 'fadeOut', start: 5, end: 1, cycle: 1 })
    expect(animation!.exit!.duration).toBeGreaterThan(0)
  })
})

describe('fromOverlayAnimation', () => {
  it('sem animação, devolve o padrão', () => {
    expect(fromOverlayAnimation(undefined)).toEqual(DEFAULT_SIMPLE_ANIMATION)
  })

  it('reconstrói início e fim a partir de startAt e duration', () => {
    const simple = fromOverlayAnimation({ enter: { type: 'fadeIn', startAt: 1, duration: 1.5 } })
    expect(simple).toMatchObject({ type: 'fadeIn', start: 1, end: 2.5 })
  })

  it('reconstrói a fase de saída', () => {
    const simple = fromOverlayAnimation({ exit: { type: 'fadeOut', startAt: 4, duration: 1 } })
    expect(simple).toMatchObject({ type: 'fadeOut', start: 4, end: 5 })
  })

  it('reconstrói o ciclo da piscada', () => {
    const simple = fromOverlayAnimation({ loop: { type: 'blink', duration: 0.4 } })
    expect(simple).toMatchObject({ type: 'blink', cycle: 0.4 })
  })

  it('ida e volta preserva o que a interface consegue expressar', () => {
    for (const simple of [
      { type: 'fadeIn' as const, start: 0.5, end: 2, cycle: 1 },
      { type: 'fadeOut' as const, start: 3, end: 4.5, cycle: 1 },
    ]) {
      expect(fromOverlayAnimation(toOverlayAnimation(simple))).toMatchObject(simple)
    }
  })

  it('reporta "nenhuma" para o que a interface simples não representa', () => {
    const simple = fromOverlayAnimation({
      enter: { type: 'typewriter', startAt: 0, duration: 1 },
    })
    expect(simple.type).toBe('none')
  })
})
