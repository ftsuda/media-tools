import { describe, it, expect } from 'vitest'
import { stillPreviewTime } from './stillTimeline'

// T129b — a pré-visualização da imagem estática percorre o trecho declarado,
// em vez de contar tempo de parede desde o carregamento da página.

describe('stillPreviewTime', () => {
  const trecho = [{ start: 2, end: 5 }]

  it('começa no início do trecho, não em zero', () => {
    expect(stillPreviewTime(0, trecho, 10)).toBeCloseTo(2, 3)
  })

  it('avança dentro do trecho', () => {
    expect(stillPreviewTime(1, trecho, 10)).toBeCloseTo(3, 3)
    expect(stillPreviewTime(2.5, trecho, 10)).toBeCloseTo(4.5, 3)
  })

  it('nunca passa do fim do trecho', () => {
    for (let t = 0; t < 12; t += 0.37) {
      const time = stillPreviewTime(t, trecho, 10)
      expect(time).toBeGreaterThanOrEqual(2)
      expect(time).toBeLessThan(5)
    }
  })

  it('reinicia no início do trecho ao completar a volta', () => {
    expect(stillPreviewTime(3, trecho, 10)).toBeCloseTo(2, 3)
    expect(stillPreviewTime(3.5, trecho, 10)).toBeCloseTo(2.5, 3)
  })

  it('salta os intervalos não marcados entre trechos', () => {
    const dois = [
      { start: 0, end: 1 },
      { start: 8, end: 9 },
    ]
    expect(stillPreviewTime(0.5, dois, 10)).toBeCloseTo(0.5, 3)
    // Passado 1 s de saída, a fonte pula para o segundo trecho
    expect(stillPreviewTime(1.5, dois, 10)).toBeCloseTo(8.5, 3)
  })

  it('sem trechos, percorre a duração declarada inteira', () => {
    expect(stillPreviewTime(0, [], 10)).toBeCloseTo(0, 3)
    expect(stillPreviewTime(7, [], 10)).toBeCloseTo(7, 3)
    expect(stillPreviewTime(11, [], 10)).toBeCloseTo(1, 3)
  })

  it('sem trechos e sem duração, fica parado em zero', () => {
    expect(stillPreviewTime(5, [], 0)).toBe(0)
  })

  it('tempo negativo não sai da linha de tempo', () => {
    expect(stillPreviewTime(-0.5, trecho, 10)).toBeCloseTo(4.5, 3)
  })
})
