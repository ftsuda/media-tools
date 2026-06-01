import { renderHook } from '@testing-library/react'
import { useSegmentPlayback, getNextSegmentTime } from './useSegmentPlayback'
import type { Segment } from '../../../types'

// T073 — useSegmentPlayback: próximo currentTime após fim do segmento

const SEGMENTS: Segment[] = [
  { start: 2, end: 5 },
  { start: 8, end: 12 },
]

describe('getNextSegmentTime', () => {
  it('retorna null quando não há segmentos', () => {
    expect(getNextSegmentTime(3, [])).toBeNull()
  })

  it('retorna início do próximo segmento quando currentTime excede fim do atual', () => {
    // t=5.1, dentro da pausa entre seg 1 e seg 2 → pula para seg 2
    expect(getNextSegmentTime(5.1, SEGMENTS)).toBe(8)
  })

  it('retorna null quando está dentro de um segmento válido', () => {
    expect(getNextSegmentTime(3, SEGMENTS)).toBeNull()
  })

  it('retorna null quando passou de todos os segmentos', () => {
    expect(getNextSegmentTime(13, SEGMENTS)).toBeNull()
  })

  it('retorna início do primeiro segmento quando currentTime é menor que o primeiro', () => {
    expect(getNextSegmentTime(0, SEGMENTS)).toBe(2)
  })
})

describe('useSegmentPlayback', () => {
  it('retorna função getNextSegmentTime', () => {
    const { result } = renderHook(() => useSegmentPlayback())
    expect(typeof result.current.getNextSegmentTime).toBe('function')
  })
})
