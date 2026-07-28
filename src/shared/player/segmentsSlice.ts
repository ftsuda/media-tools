import { normalizeSegments } from '../utils/normalizeSegments'
import type { Segment } from '../../types'

/**
 * T139 — Fatia Zustand de trechos, compartilhada pelas duas ferramentas.
 *
 * Antes cada store tinha o seu `segments` com CRUD próprio e nenhuma
 * validação: adicionar era `[...segments, segment]`, e a ordenação, o corte na
 * duração e a fusão de sobreposições só aconteciam na exportação (D10). A
 * lista na tela e o arquivo gerado podiam discordar.
 *
 * É uma **fábrica**, não um store global: cada ferramenta espalha a fatia
 * dentro do seu próprio store. O código é um só, o estado não — o TextArt
 * continua persistindo os trechos dele no IndexedDB, e a passagem de uma
 * ferramenta para a outra continua sendo explícita ("Usar no TextArt").
 *
 * O rascunho (`segmentDraft`) mora aqui, e não no editor, porque os atalhos
 * `M`, `I` e `O` precisam escrever nele a partir do registro central de
 * teclado (T138), que não tem acesso ao estado local de um componente.
 */

export interface SegmentDraft {
  start: number
  end: number
  /** `true` entre marcar o início e fechar o trecho — o fluxo do atalho `M`. */
  pending: boolean
}

export const EMPTY_DRAFT: SegmentDraft = { start: 0, end: 0, pending: false }

export const INVALID_SEGMENT_MESSAGE = 'O tempo de fim deve ser maior que o de início.'

export interface SegmentsSlice {
  segments: Segment[]
  segmentDraft: SegmentDraft
  /** Mensagem da última tentativa recusada; `null` quando não há. */
  segmentError: string | null
  /**
   * Insere e renormaliza a lista inteira. `duration` é opcional: sem ela o
   * trecho não é limitado, como em `buildTimeline`.
   */
  addSegment: (segment: Segment, duration?: number) => void
  removeSegment: (index: number) => void
  clearSegments: () => void
  setSegmentDraft: (patch: Partial<Pick<SegmentDraft, 'start' | 'end'>>) => void
  /** Marca o início na posição informada e passa a esperar o fim. */
  markSegmentStart: (time: number) => void
  markSegmentEnd: (time: number) => void
  /** Valida o rascunho e adiciona; preenche `segmentError` se recusar. */
  commitSegment: (duration?: number) => void
  /** Atalho `M`: marca o início ou, se já havia um, fecha o trecho. */
  markSegment: (time: number, duration?: number) => void
}

type SegmentsSet = (updater: (state: SegmentsSlice) => Partial<SegmentsSlice>) => void
type SegmentsGet = () => SegmentsSlice

export function createSegmentsSlice(set: SegmentsSet, get: SegmentsGet): SegmentsSlice {
  function commitSegment(duration?: number): void {
    const { start, end } = get().segmentDraft
    if (!(end > start)) {
      set(() => ({ segmentError: INVALID_SEGMENT_MESSAGE }))
      return
    }
    set((state) => ({
      segments: normalizeSegments([...state.segments, { start, end }], duration),
      segmentDraft: { start, end, pending: false },
      segmentError: null,
    }))
  }

  return {
    segments: [],
    segmentDraft: EMPTY_DRAFT,
    segmentError: null,

    addSegment: (segment, duration) =>
      set((state) => ({
        segments: normalizeSegments([...state.segments, segment], duration),
      })),

    removeSegment: (index) =>
      set((state) => ({ segments: state.segments.filter((_, i) => i !== index) })),

    clearSegments: () =>
      set(() => ({ segments: [], segmentDraft: EMPTY_DRAFT, segmentError: null })),

    setSegmentDraft: (patch) =>
      set((state) => ({ segmentDraft: { ...state.segmentDraft, ...patch } })),

    // Marcar o início joga o fim junto: o trecho nasce vazio na posição atual
    // e cresce conforme o vídeo avança, em vez de herdar um fim antigo
    markSegmentStart: (time) =>
      set(() => ({
        segmentDraft: { start: time, end: time, pending: true },
        segmentError: null,
      })),

    markSegmentEnd: (time) =>
      set((state) => ({ segmentDraft: { ...state.segmentDraft, end: time } })),

    commitSegment,

    markSegment: (time, duration) => {
      if (get().segmentDraft.pending) {
        set((state) => ({ segmentDraft: { ...state.segmentDraft, end: time } }))
        commitSegment(duration)
      } else {
        set(() => ({
          segmentDraft: { start: time, end: time, pending: true },
          segmentError: null,
        }))
      }
    },
  }
}

/**
 * Assinatura mínima de um store Zustand que contém a fatia. Aceita o hook de
 * qualquer store mais amplo — é o que permite ao `VideoWorkbench` servir as
 * duas ferramentas sem conhecer nenhuma delas.
 */
export type SegmentsStoreHook = <T>(selector: (state: SegmentsSlice) => T) => T
