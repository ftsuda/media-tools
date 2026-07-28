import { describe, it, expect } from 'vitest'
import { buildTimeline } from './buildTimeline'

const FPS = 25
const DURATION = 4

function timeline(segments: { start: number; end: number }[], duration = DURATION, fps = FPS) {
  return buildTimeline(segments, duration, fps)
}

describe('buildTimeline', () => {
  it('mantém um trecho simples e conta os quadros', () => {
    const t = timeline([{ start: 1, end: 2 }])

    expect(t.chunks).toHaveLength(1)
    expect(t.chunks[0]).toMatchObject({ start: 1, end: 2, frames: 25, firstFrame: 0 })
    expect(t.totalFrames).toBe(25)
    expect(t.duration).toBeCloseTo(1, 10)
  })

  it('ordena trechos fora de ordem', () => {
    const t = timeline([
      { start: 3, end: 3.5 },
      { start: 0.5, end: 1 },
      { start: 2, end: 2.4 },
    ])

    expect(t.chunks.map((c) => c.start)).toEqual([0.5, 2, 3])
  })

  it('funde trechos sobrepostos em um só', () => {
    const t = timeline([
      { start: 0.5, end: 1.5 },
      { start: 1, end: 2 },
    ])

    expect(t.chunks).toHaveLength(1)
    expect(t.chunks[0]).toMatchObject({ start: 0.5, end: 2 })
    // A sobreposição não é contada duas vezes (D10)
    expect(t.totalFrames).toBe(Math.round(1.5 * FPS))
  })

  it('funde trechos adjacentes: na saída não haveria emenda alguma', () => {
    const t = timeline([
      { start: 0, end: 1 },
      { start: 1, end: 2 },
    ])

    expect(t.chunks).toHaveLength(1)
    expect(t.chunks[0]).toMatchObject({ start: 0, end: 2 })
  })

  it('funde um trecho inteiramente contido em outro', () => {
    const t = timeline([
      { start: 0, end: 3 },
      { start: 1, end: 2 },
    ])

    expect(t.chunks).toHaveLength(1)
    expect(t.chunks[0]).toMatchObject({ start: 0, end: 3 })
  })

  it('preserva trechos não contíguos separados', () => {
    const t = timeline([
      { start: 0, end: 1 },
      { start: 2, end: 3 },
    ])

    expect(t.chunks).toHaveLength(2)
    expect(t.chunks[0]).toMatchObject({ firstFrame: 0, frames: 25 })
    expect(t.chunks[1]).toMatchObject({ firstFrame: 25, frames: 25 })
    expect(t.totalFrames).toBe(50)
  })

  it('limita o fim à duração do vídeo', () => {
    const t = timeline([{ start: 3, end: 10 }])

    expect(t.chunks[0]).toMatchObject({ start: 3, end: DURATION })
    expect(t.totalFrames).toBe(25)
  })

  it('limita o início a zero', () => {
    const t = timeline([{ start: -2, end: 1 }])

    expect(t.chunks[0]).toMatchObject({ start: 0, end: 1 })
  })

  it('descarta trechos inteiramente além da duração', () => {
    const t = timeline([
      { start: 0, end: 1 },
      { start: 8, end: 9 },
    ])

    expect(t.chunks).toHaveLength(1)
    expect(t.chunks[0]).toMatchObject({ start: 0, end: 1 })
  })

  it('normaliza trechos invertidos', () => {
    const t = timeline([{ start: 2, end: 1 }])

    expect(t.chunks[0]).toMatchObject({ start: 1, end: 2 })
  })

  it('descarta trechos degenerados: vazios, menores que um quadro e não numéricos', () => {
    const t = timeline([
      { start: 1, end: 1 },
      { start: 2, end: 2.01 }, // 0,25 quadro a 25 fps
      { start: Number.NaN, end: 3 },
      { start: 0, end: Number.POSITIVE_INFINITY },
    ])

    expect(t.chunks).toHaveLength(0)
    expect(t.totalFrames).toBe(0)
    expect(t.duration).toBe(0)
  })

  it('devolve linha de tempo vazia para lista vazia', () => {
    const t = timeline([])

    expect(t.chunks).toEqual([])
    expect(t.totalFrames).toBe(0)
    expect(t.duration).toBe(0)
  })

  it('resolve o caso combinado: fora de ordem, sobreposto e além da duração', () => {
    const t = timeline([
      { start: 3.5, end: 6 },
      { start: 0.4, end: 0.8 },
      { start: 0.6, end: 1.2 },
    ])

    expect(t.chunks).toHaveLength(2)
    expect(t.chunks[0]).toMatchObject({ start: 0.4, end: 1.2, firstFrame: 0 })
    expect(t.chunks[1]).toMatchObject({ start: 3.5, end: DURATION })
    expect(t.totalFrames).toBe(t.chunks[0]!.frames + t.chunks[1]!.frames)
  })

  it('não limita quando a duração é desconhecida', () => {
    const t = buildTimeline([{ start: 0, end: 2 }], Number.NaN, FPS)

    expect(t.chunks[0]).toMatchObject({ start: 0, end: 2 })
  })

  describe('sourceTimeAt', () => {
    it('mapeia o quadro de saída para o instante da fonte dentro do trecho', () => {
      const t = timeline([{ start: 1, end: 2 }])

      expect(t.sourceTimeAt(0)).toBeCloseTo(1, 10)
      expect(t.sourceTimeAt(1)).toBeCloseTo(1 + 1 / FPS, 10)
      expect(t.sourceTimeAt(24)).toBeCloseTo(1 + 24 / FPS, 10)
    })

    it('salta para o trecho seguinte sem interromper a numeração de saída', () => {
      const t = timeline([
        { start: 0, end: 1 },
        { start: 3, end: 3.4 },
      ])

      expect(t.sourceTimeAt(24)).toBeCloseTo(24 / FPS, 10)
      // O quadro 25 é o primeiro do segundo trecho: continua a numeração da
      // saída, mas na fonte pula para 3 s (DT-017)
      expect(t.sourceTimeAt(25)).toBeCloseTo(3, 10)
      expect(t.sourceTimeAt(26)).toBeCloseTo(3 + 1 / FPS, 10)
    })

    it('devolve null fora da faixa', () => {
      const t = timeline([{ start: 1, end: 2 }])

      expect(t.sourceTimeAt(-1)).toBeNull()
      expect(t.sourceTimeAt(25)).toBeNull()
      expect(t.sourceTimeAt(1.5)).toBeNull()
    })
  })
})
