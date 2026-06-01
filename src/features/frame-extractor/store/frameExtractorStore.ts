import { create } from 'zustand'
import type { Frame } from '../../../types'

interface FrameExtractorState {
  frames: Frame[]
  selectedFrameId: string | null
  addFrame: (frame: Omit<Frame, 'id'>) => void
  selectFrame: (id: string) => void
  removeFrame: (id: string) => void
  clearFrames: () => void
}

function generateId(): string {
  return Math.random().toString(36).slice(2, 10)
}

export const useFrameExtractorStore = create<FrameExtractorState>()((set) => ({
  frames: [],
  selectedFrameId: null,

  addFrame: (frame) =>
    set((state) => {
      const newFrame: Frame = { id: generateId(), ...frame }
      const frames = [...state.frames, newFrame].sort((a, b) => a.time - b.time)
      return { frames }
    }),

  selectFrame: (id) => set({ selectedFrameId: id }),

  removeFrame: (id) =>
    set((state) => ({ frames: state.frames.filter((f) => f.id !== id) })),

  clearFrames: () => set({ frames: [], selectedFrameId: null }),
}))
