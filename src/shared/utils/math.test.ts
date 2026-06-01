import { clamp, lerp, normalizeFps } from './math'

describe('clamp', () => {
  it('retorna o valor quando está dentro dos limites', () => {
    expect(clamp(5, 0, 10)).toBe(5)
  })

  it('retorna min quando o valor é menor que o mínimo', () => {
    expect(clamp(-5, 0, 10)).toBe(0)
  })

  it('retorna max quando o valor é maior que o máximo', () => {
    expect(clamp(15, 0, 10)).toBe(10)
  })

  it('funciona com floats', () => {
    expect(clamp(0.5, 0, 1)).toBe(0.5)
    expect(clamp(-0.1, 0, 1)).toBe(0)
    expect(clamp(1.1, 0, 1)).toBe(1)
  })

  it('funciona quando min === max', () => {
    expect(clamp(5, 3, 3)).toBe(3)
  })
})

describe('lerp', () => {
  it('retorna a para t=0', () => {
    expect(lerp(0, 10, 0)).toBe(0)
  })

  it('retorna b para t=1', () => {
    expect(lerp(0, 10, 1)).toBe(10)
  })

  it('retorna o ponto médio para t=0.5', () => {
    expect(lerp(0, 10, 0.5)).toBe(5)
  })

  it('funciona com valores negativos', () => {
    expect(lerp(-10, 10, 0.5)).toBe(0)
  })

  it('funciona com a > b (interpolação decrescente)', () => {
    expect(lerp(10, 0, 0.25)).toBe(7.5)
  })
})

describe('normalizeFps', () => {
  it.each([
    [30.0, 30],
    [30.2, 30],
    [29.9, 29.97],
    [24.0, 24],
    [23.9, 23.976],
    [60.0, 60],
    [59.9, 59.94],
    [25.0, 25],
    [50.0, 50],
  ])('normaliza %.3f → %s fps', (raw, expected) => {
    expect(normalizeFps(raw)).toBe(expected)
  })
})
