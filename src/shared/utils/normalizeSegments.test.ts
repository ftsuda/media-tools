import { describe, it, expect } from 'vitest'
import { normalizeSegments } from './normalizeSegments'

// T139 — a mesma regra que o buildTimeline aplicava só na exportação, agora
// também no momento em que o trecho entra na lista (D10).

describe('normalizeSegments', () => {
  it('devolve lista vazia para entrada vazia', () => {
    expect(normalizeSegments([])).toEqual([])
  })

  it('ordena por início', () => {
    expect(normalizeSegments([{ start: 5, end: 6 }, { start: 1, end: 2 }])).toEqual([
      { start: 1, end: 2 },
      { start: 5, end: 6 },
    ])
  })

  it('funde trechos sobrepostos', () => {
    expect(normalizeSegments([{ start: 0, end: 3 }, { start: 2, end: 5 }])).toEqual([
      { start: 0, end: 5 },
    ])
  })

  it('funde trechos adjacentes — na saída não haveria emenda entre eles', () => {
    expect(normalizeSegments([{ start: 0, end: 1 }, { start: 1, end: 2 }])).toEqual([
      { start: 0, end: 2 },
    ])
  })

  it('absorve o trecho contido em outro', () => {
    expect(normalizeSegments([{ start: 0, end: 10 }, { start: 3, end: 4 }])).toEqual([
      { start: 0, end: 10 },
    ])
  })

  it('mantém separados os trechos que não se tocam', () => {
    const segments = [{ start: 0, end: 1 }, { start: 2, end: 3 }]
    expect(normalizeSegments(segments)).toEqual(segments)
  })

  it('desinverte o trecho marcado de trás para frente', () => {
    expect(normalizeSegments([{ start: 8, end: 2 }])).toEqual([{ start: 2, end: 8 }])
  })

  it('descarta trecho degenerado', () => {
    expect(normalizeSegments([{ start: 4, end: 4 }])).toEqual([])
  })

  it('descarta instantes não finitos', () => {
    expect(normalizeSegments([{ start: NaN, end: 3 }, { start: 0, end: Infinity }])).toEqual([])
  })

  it('limita à duração informada', () => {
    expect(normalizeSegments([{ start: 1, end: 99 }], 10)).toEqual([{ start: 1, end: 10 }])
  })

  it('elimina o trecho que começa depois da duração', () => {
    expect(normalizeSegments([{ start: 20, end: 30 }], 10)).toEqual([])
  })

  it('não corta quando a duração ainda é desconhecida', () => {
    // Fonte sem metadados: cortar em 0 transformaria tudo em trecho vazio
    expect(normalizeSegments([{ start: 1, end: 99 }])).toEqual([{ start: 1, end: 99 }])
    expect(normalizeSegments([{ start: 1, end: 99 }], 0)).toEqual([{ start: 1, end: 99 }])
    expect(normalizeSegments([{ start: 1, end: 99 }], Infinity)).toEqual([{ start: 1, end: 99 }])
  })

  it('leva o início negativo para zero', () => {
    expect(normalizeSegments([{ start: -5, end: 2 }])).toEqual([{ start: 0, end: 2 }])
  })

  it('não altera os objetos recebidos', () => {
    const original = [{ start: 2, end: 5 }, { start: 1, end: 3 }]
    const copy = original.map((s) => ({ ...s }))
    normalizeSegments(original)
    expect(original).toEqual(copy)
  })
})
