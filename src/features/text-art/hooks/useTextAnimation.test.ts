import { renderHook } from '@testing-library/react'
import { useTextAnimation, calculateOpacity } from './useTextAnimation'

// T068 — useTextAnimation: opacidade calculada em t para aparecer/desaparecer/piscante

describe('calculateOpacity', () => {
  it('retorna 1 quando tipo é none', () => {
    expect(calculateOpacity('none', 0, 0, 10)).toBe(1)
  })

  it('tipo fadeIn: opacidade 0 no início e 1 ao final', () => {
    expect(calculateOpacity('fadeIn', 0, 0, 10)).toBeCloseTo(0, 5)
    expect(calculateOpacity('fadeIn', 10, 0, 10)).toBeCloseTo(1, 5)
  })

  it('tipo fadeIn: opacidade proporcional no meio', () => {
    expect(calculateOpacity('fadeIn', 5, 0, 10)).toBeCloseTo(0.5, 2)
  })

  it('tipo fadeOut: opacidade 1 no início e 0 ao final', () => {
    expect(calculateOpacity('fadeOut', 0, 0, 10)).toBeCloseTo(1, 5)
    expect(calculateOpacity('fadeOut', 10, 0, 10)).toBeCloseTo(0, 5)
  })

  it('tipo blink: alterna entre 0 e 1 em ciclos', () => {
    // 0.5Hz: period=2s, at t=0.5 → meio do ciclo → pode ser 0 ou 1
    const v0 = calculateOpacity('blink', 0, 0, 10)
    const v1 = calculateOpacity('blink', 0.5, 0, 10)
    // Deve ter alternado
    expect(Math.abs(v0 - v1)).toBeGreaterThan(0.5)
  })

  it('retorna 1 fora do intervalo timeStart-timeEnd', () => {
    expect(calculateOpacity('fadeIn', 15, 5, 10)).toBe(1) // t depois do fim
    expect(calculateOpacity('fadeIn', 3, 5, 10)).toBe(1)  // t antes do início
  })
})

describe('useTextAnimation', () => {
  it('retorna função calculateOpacity', () => {
    const { result } = renderHook(() => useTextAnimation())
    expect(typeof result.current.calculateOpacity).toBe('function')
  })
})
