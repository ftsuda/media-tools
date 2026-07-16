import { create } from 'zustand'
import type { Frame, Segment, RecordingState } from '../../../types'

interface FrameExtractorState {
  frames: Frame[]
  selectedFrameId: string | null
  checkedIds: string[]
  segments: Segment[]
  recordingState: RecordingState
  addFrame: (frame: Omit<Frame, 'id'>) => void
  selectFrame: (id: string) => void
  removeFrame: (id: string) => void
  clearFrames: () => void
  toggleChecked: (id: string) => void
  clearChecked: () => void
  addSegment: (segment: Segment) => void
  removeSegment: (index: number) => void
  clearSegments: () => void
  setRecordingState: (state: RecordingState) => void
}

function generateId(): string {
  return Math.random().toString(36).slice(2, 10)
}

export const useFrameExtractorStore = create<FrameExtractorState>()((set) => ({
  frames: [],
  selectedFrameId: null,
  checkedIds: [],
  segments: [],
  recordingState: 'idle',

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

  addSegment: (segment) => set((state) => ({ segments: [...state.segments, segment] })),

  removeSegment: (index) =>
    set((state) => ({ segments: state.segments.filter((_, i) => i !== index) })),

  clearSegments: () => set({ segments: [], recordingState: 'idle' }),

  setRecordingState: (recordingState) => set({ recordingState }),
}))
