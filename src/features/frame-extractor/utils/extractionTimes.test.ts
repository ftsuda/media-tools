import { describe, it, expect } from 'vitest'
import { extractionTimes } from './extractionTimes'

// T165 — com trechos marcados, eles são a linha de tempo da extração.

const FULL = { count: 5, startPct: 0, endPct: 100 }

describe('extractionTimes', () => {
  it('sem trecho marcado, cobre o vídeo inteiro', () => {
    expect(extractionTimes([], 10, FULL)).toEqual([0, 2.5, 5, 7.5, 10])
  })

  it('com um trecho, cobre só ele', () => {
    expect(extractionTimes([{ start: 4, end: 8 }], 100, FULL)).toEqual([4, 5, 6, 7, 8])
  })

  // O que está fora dos trechos nunca é visitado — é o ponto da mudança
  it('com dois trechos, nenhum instante cai no buraco entre eles', () => {
    const times = extractionTimes([{ start: 0, end: 2 }, { start: 8, end: 10 }], 10, FULL)

    expect(times).toEqual([0, 1, 2, 9, 10])
    expect(times.some((t) => t > 2 && t < 8)).toBe(false)
  })

  // `count` é o total, não por trecho: um trecho três vezes maior leva três
  // vezes mais quadros
  it('reparte os quadros na proporção da duração de cada trecho', () => {
    const times = extractionTimes([{ start: 0, end: 3 }, { start: 10, end: 11 }], 20, {
      count: 5,
      startPct: 0,
      endPct: 100,
    })

    expect(times).toEqual([0, 1, 2, 3, 11])
    expect(times.filter((t) => t <= 3)).toHaveLength(4)
  })

  it('porcentagens valem sobre o tempo marcado, não sobre o arquivo', () => {
    // 20% a 60% de 4 s marcados = de 0,8 s a 2,4 s DENTRO do trecho
    const times = extractionTimes([{ start: 10, end: 14 }], 60, {
      count: 3,
      startPct: 20,
      endPct: 60,
    })

    expect(times).toEqual([10.8, 11.6, 12.4])
  })

  it('um quadro só sai do início da faixa pedida', () => {
    expect(extractionTimes([], 10, { count: 1, startPct: 50, endPct: 100 })).toEqual([5])
  })

  it('trecho degenerado é ignorado; sobrando nenhum, vale o vídeo', () => {
    expect(extractionTimes([{ start: 5, end: 5 }], 10, { count: 2, startPct: 0, endPct: 100 }))
      .toEqual([0, 10])
  })

  it('sem vídeo e sem trecho, não há o que extrair', () => {
    expect(extractionTimes([], 0, FULL)).toEqual([])
    expect(extractionTimes([], 10, { count: 0, startPct: 0, endPct: 100 })).toEqual([])
  })

  it('nenhum instante escapa dos trechos marcados', () => {
    const segments = [{ start: 1, end: 2 }, { start: 5, end: 5.5 }, { start: 9, end: 12 }]
    const times = extractionTimes(segments, 20, { count: 37, startPct: 0, endPct: 100 })

    for (const t of times) {
      const dentro = segments.some((s) => t >= s.start - 1e-9 && t <= s.end + 1e-9)
      expect(dentro, `instante ${t} fora dos trechos`).toBe(true)
    }
  })
})
