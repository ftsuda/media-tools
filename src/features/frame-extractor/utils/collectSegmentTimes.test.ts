import { collectSegmentTimes } from './collectSegmentTimes'

// Export GIF — amostragem de instantes dentro dos segmentos

describe('collectSegmentTimes', () => {
  it('amostra a 1/fps dentro do segmento e inclui o fim', () => {
    const times = collectSegmentTimes([{ start: 0, end: 0.5 }], 10)
    expect(times).toHaveLength(6)
    expect(times[0]).toBe(0)
    expect(times[1]).toBeCloseTo(0.1, 9)
    expect(times[times.length - 1]).toBeCloseTo(0.5, 9)
  })

  it('concatena múltiplos segmentos na ordem', () => {
    const times = collectSegmentTimes([{ start: 0, end: 0.2 }, { start: 1, end: 1.2 }], 10)
    expect(times[0]).toBe(0)
    expect(times.some((t) => t >= 1)).toBe(true)
    expect(times[times.length - 1]).toBeCloseTo(1.2, 9)
  })

  it('ignora segmentos invertidos ou vazios', () => {
    expect(collectSegmentTimes([{ start: 5, end: 5 }, { start: 3, end: 2 }], 10)).toEqual([])
  })

  it('retorna vazio para fps inválido ou sem segmentos', () => {
    expect(collectSegmentTimes([], 10)).toEqual([])
    expect(collectSegmentTimes([{ start: 0, end: 1 }], 0)).toEqual([])
  })
})
