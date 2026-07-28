import { create } from 'zustand'
import { createSegmentsSlice, type SegmentsSlice } from '../../../shared/player/segmentsSlice'
import type { Frame } from '../../../types'

interface FrameExtractorState extends SegmentsSlice {
  frames: Frame[]
  selectedFrameId: string | null
  checkedIds: string[]
  addFrame: (frame: Omit<Frame, 'id'>) => void
  selectFrame: (id: string) => void
  removeFrame: (id: string) => void
  clearFrames: () => void
  toggleChecked: (id: string) => void
  clearChecked: () => void
}

function generateId(): string {
  return Math.random().toString(36).slice(2, 10)
}

export const useFrameExtractorStore = create<FrameExtractorState>()((set, get) => ({
  // Trechos, rascunho e validação vêm da fatia compartilhada (T139)
  ...createSegmentsSlice(set, get),

  frames: [],
  selectedFrameId: null,
  checkedIds: [],

  addFrame: (frame) =>
    set((state) => {
      const newFrame: Frame = { id: generateId(), ...frame }
      const frames = [...state.frames, newFrame].sort((a, b) => a.time - b.time)
      return { frames }
    }),

  selectFrame: (id) => set({ selectedFrameId: id }),

  removeFrame: (id) =>
    set((state) => ({
      frames: state.frames.filter((f) => f.id !== id),
      checkedIds: state.checkedIds.filter((c) => c !== id),
    })),

  clearFrames: () => set({ frames: [], selectedFrameId: null, checkedIds: [] }),

  toggleChecked: (id) =>
    set((state) => ({
      checkedIds: state.checkedIds.includes(id)
        ? state.checkedIds.filter((c) => c !== id)
        : [...state.checkedIds, id],
    })),

  clearChecked: () => set({ checkedIds: [] }),
}))
