import { describe, it, expect, beforeEach } from 'vitest'
import { create } from 'zustand'
import {
  createSegmentsSlice,
  EMPTY_DRAFT,
  INVALID_SEGMENT_MESSAGE,
  type SegmentsSlice,
} from './segmentsSlice'

// T139 — as mesmas garantias do buildTimeline (T116), agora no nível do store:
// o que a lista mostra é o que a exportação vai produzir.

const useTestStore = create<SegmentsSlice>()((set, get) => createSegmentsSlice(set, get))

describe('segmentsSlice', () => {
  beforeEach(() => {
    useTestStore.setState({ segments: [], segmentDraft: EMPTY_DRAFT, segmentError: null })
  })

  describe('addSegment', () => {
    it('adiciona o primeiro trecho', () => {
      useTestStore.getState().addSegment({ start: 1, end: 2 })
      expect(useTestStore.getState().segments).toEqual([{ start: 1, end: 2 }])
    })

    it('mantém a lista ordenada mesmo se o trecho novo vier antes', () => {
      useTestStore.getState().addSegment({ start: 5, end: 6 })
      useTestStore.getState().addSegment({ start: 1, end: 2 })
      expect(useTestStore.getState().segments).toEqual([
        { start: 1, end: 2 },
        { start: 5, end: 6 },
      ])
    })

    it('funde o trecho que se sobrepõe a um existente', () => {
      useTestStore.getState().addSegment({ start: 0, end: 3 })
      useTestStore.getState().addSegment({ start: 2, end: 5 })
      expect(useTestStore.getState().segments).toEqual([{ start: 0, end: 5 }])
    })

    it('limita o trecho à duração informada', () => {
      useTestStore.getState().addSegment({ start: 1, end: 99 }, 10)
      expect(useTestStore.getState().segments).toEqual([{ start: 1, end: 10 }])
    })

    it('descarta o trecho degenerado em vez de guardá-lo', () => {
      useTestStore.getState().addSegment({ start: 4, end: 4 })
      expect(useTestStore.getState().segments).toEqual([])
    })
  })

  describe('removeSegment e clearSegments', () => {
    it('remove pelo índice', () => {
      useTestStore.getState().addSegment({ start: 0, end: 1 })
      useTestStore.getState().addSegment({ start: 2, end: 3 })
      useTestStore.getState().removeSegment(0)
      expect(useTestStore.getState().segments).toEqual([{ start: 2, end: 3 }])
    })

    it('limpa a lista e o rascunho juntos', () => {
      useTestStore.getState().markSegmentStart(4)
      useTestStore.getState().addSegment({ start: 0, end: 1 })
      useTestStore.getState().clearSegments()
      expect(useTestStore.getState().segments).toEqual([])
      expect(useTestStore.getState().segmentDraft).toEqual(EMPTY_DRAFT)
    })
  })

  describe('rascunho', () => {
    it('marcar o início leva o fim junto e passa a esperar o fim', () => {
      useTestStore.getState().markSegmentStart(3.5)
      expect(useTestStore.getState().segmentDraft).toEqual({ start: 3.5, end: 3.5, pending: true })
    })

    it('marcar o fim preserva o início', () => {
      useTestStore.getState().markSegmentStart(1)
      useTestStore.getState().markSegmentEnd(4)
      expect(useTestStore.getState().segmentDraft).toEqual({ start: 1, end: 4, pending: true })
    })

    it('setSegmentDraft altera um campo de cada vez', () => {
      useTestStore.getState().setSegmentDraft({ end: 9 })
      expect(useTestStore.getState().segmentDraft).toEqual({ start: 0, end: 9, pending: false })
    })
  })

  describe('commitSegment', () => {
    it('adiciona o rascunho e encerra a espera', () => {
      useTestStore.getState().markSegmentStart(1)
      useTestStore.getState().markSegmentEnd(2)
      useTestStore.getState().commitSegment()
      expect(useTestStore.getState().segments).toEqual([{ start: 1, end: 2 }])
      expect(useTestStore.getState().segmentDraft.pending).toBe(false)
      expect(useTestStore.getState().segmentError).toBeNull()
    })

    it('recusa fim menor ou igual ao início, sem tocar na lista', () => {
      useTestStore.getState().setSegmentDraft({ start: 5, end: 5 })
      useTestStore.getState().commitSegment()
      expect(useTestStore.getState().segments).toEqual([])
      expect(useTestStore.getState().segmentError).toBe(INVALID_SEGMENT_MESSAGE)
    })

    it('limpa o erro na tentativa seguinte, se ela for válida', () => {
      useTestStore.getState().setSegmentDraft({ start: 5, end: 5 })
      useTestStore.getState().commitSegment()
      useTestStore.getState().setSegmentDraft({ end: 7 })
      useTestStore.getState().commitSegment()
      expect(useTestStore.getState().segmentError).toBeNull()
      expect(useTestStore.getState().segments).toEqual([{ start: 5, end: 7 }])
    })
  })

  describe('markSegment — o fluxo do atalho M', () => {
    it('a primeira chamada marca o início', () => {
      useTestStore.getState().markSegment(2)
      expect(useTestStore.getState().segmentDraft).toEqual({ start: 2, end: 2, pending: true })
      expect(useTestStore.getState().segments).toEqual([])
    })

    it('a segunda fecha o trecho', () => {
      useTestStore.getState().markSegment(2)
      useTestStore.getState().markSegment(5)
      expect(useTestStore.getState().segments).toEqual([{ start: 2, end: 5 }])
      expect(useTestStore.getState().segmentDraft.pending).toBe(false)
    })

    it('a segunda chamada no mesmo instante recusa e continua esperando o fim', () => {
      useTestStore.getState().markSegment(2)
      useTestStore.getState().markSegment(2)
      expect(useTestStore.getState().segments).toEqual([])
      expect(useTestStore.getState().segmentError).toBe(INVALID_SEGMENT_MESSAGE)
      expect(useTestStore.getState().segmentDraft.pending).toBe(true)
    })

    it('repassa a duração ao fechar o trecho', () => {
      useTestStore.getState().markSegment(1)
      useTestStore.getState().markSegment(50, 10)
      expect(useTestStore.getState().segments).toEqual([{ start: 1, end: 10 }])
    })
  })
})
