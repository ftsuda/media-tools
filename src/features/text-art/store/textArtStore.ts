import { create } from 'zustand'
import {
  createSegmentsSlice,
  EMPTY_DRAFT,
  type SegmentsSlice,
} from '../../../shared/player/segmentsSlice'
import type { Overlay, OverlayInit } from '../../../types'

/** Duração inicial da linha de tempo de uma imagem estática, em segundos (T129a). */
export const DEFAULT_STILL_DURATION = 10

interface TextArtState extends SegmentsSlice {
  overlays: Overlay[]
  selectedOverlayId: string | null
  /**
   * Duração declarada quando a mídia é uma imagem: ela não tem duração
   * própria, e sem um limite não há como marcar trechos nem exportar (T129a).
   */
  stillDuration: number
  blurredBgMode: boolean
  addOverlay: (overlay: OverlayInit) => void
  updateOverlay: (id: string, updates: Partial<Overlay>) => void
  removeOverlay: (id: string) => void
  selectOverlay: (id: string | null) => void
  reorderOverlays: (ids: string[]) => void
  setStillDuration: (seconds: number) => void
  setBlurredBgMode: (v: boolean) => void
  clearAll: () => void
}

function generateId(): string {
  return Math.random().toString(36).slice(2, 10)
}

export const useTextArtStore = create<TextArtState>()((set, get) => ({
  // Trechos, rascunho e validação vêm da fatia compartilhada (T139)
  ...createSegmentsSlice(set, get),

  overlays: [],
  selectedOverlayId: null,
  stillDuration: DEFAULT_STILL_DURATION,
  blurredBgMode: false,

  addOverlay: (overlay) =>
    set((s) => ({
      overlays: [...s.overlays, { id: generateId(), ...overlay } as Overlay],
    })),

  updateOverlay: (id, updates) =>
    set((s) => ({
      overlays: s.overlays.map((o) => (o.id === id ? ({ ...o, ...updates } as Overlay) : o)),
    })),

  removeOverlay: (id) => set((s) => ({ overlays: s.overlays.filter((o) => o.id !== id) })),

  selectOverlay: (selectedOverlayId) => set({ selectedOverlayId }),

  reorderOverlays: (ids) =>
    set((s) => ({
      overlays: ids
        .map((id) => s.overlays.find((o) => o.id === id))
        .filter((o): o is Overlay => o !== undefined),
    })),

  // Duração não negativa; zero significa "sem linha de tempo declarada"
  setStillDuration: (seconds) =>
    set({ stillDuration: Number.isFinite(seconds) ? Math.max(0, seconds) : 0 }),

  setBlurredBgMode: (blurredBgMode) => set({ blurredBgMode }),

  clearAll: () =>
    set({
      overlays: [],
      selectedOverlayId: null,
      segments: [],
      segmentDraft: EMPTY_DRAFT,
      segmentError: null,
      stillDuration: DEFAULT_STILL_DURATION,
    }),
}))
