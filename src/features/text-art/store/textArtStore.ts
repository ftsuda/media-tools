import { create } from 'zustand'
import type { Overlay, OverlayInit, Segment, RecordingState } from '../../../types'

interface TextArtState {
  overlays: Overlay[]
  selectedOverlayId: string | null
  segments: Segment[]
  recordingState: RecordingState
  blurredBgMode: boolean
  addOverlay: (overlay: OverlayInit) => void
  updateOverlay: (id: string, updates: Partial<Overlay>) => void
  removeOverlay: (id: string) => void
  selectOverlay: (id: string | null) => void
  reorderOverlays: (ids: string[]) => void
  addSegment: (segment: Segment) => void
  updateSegment: (index: number, segment: Segment) => void
  removeSegment: (index: number) => void
  setRecordingState: (state: RecordingState) => void
  setBlurredBgMode: (v: boolean) => void
  clearAll: () => void
}

function generateId(): string {
  return Math.random().toString(36).slice(2, 10)
}

export const useTextArtStore = create<TextArtState>()((set) => ({
  overlays: [],
  selectedOverlayId: null,
  segments: [],
  recordingState: 'idle',
  blurredBgMode: false,

  addOverlay: (overlay) =>
    set((s) => ({
      overlays: [...s.overlays, { id: generateId(), ...overlay } as Overlay],
    })),

  updateOverlay: (id, updates) =>
    set((s) => ({
      overlays: s.overlays.map((o) => (o.id === id ? ({ ...o, ...updates } as Overlay) : o)),
    })),

  removeOverlay: (id) =>
    set((s) => ({ overlays: s.overlays.filter((o) => o.id !== id) })),

  selectOverlay: (selectedOverlayId) => set({ selectedOverlayId }),

  reorderOverlays: (ids) =>
    set((s) => ({
      overlays: ids
        .map((id) => s.overlays.find((o) => o.id === id))
        .filter((o): o is Overlay => o !== undefined),
    })),

  addSegment: (segment) => set((s) => ({ segments: [...s.segments, segment] })),

  updateSegment: (index, segment) =>
    set((s) => {
      const segments = [...s.segments]
      segments[index] = segment
      return { segments }
    }),

  removeSegment: (index) =>
    set((s) => ({ segments: s.segments.filter((_, i) => i !== index) })),

  setRecordingState: (recordingState) => set({ recordingState }),

  setBlurredBgMode: (blurredBgMode) => set({ blurredBgMode }),

  clearAll: () =>
    set({ overlays: [], selectedOverlayId: null, segments: [], recordingState: 'idle' }),
}))
