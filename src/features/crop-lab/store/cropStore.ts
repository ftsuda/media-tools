import { create } from 'zustand'
import type { CropSelection, MediaDimensions } from '../../../types'

interface CropState {
  selection: CropSelection | null
  outputSize: MediaDimensions | null
  squareMode: boolean
  outScale: number
  setSelection: (selection: CropSelection | null) => void
  setOutputSize: (size: MediaDimensions) => void
  setSquareMode: (enabled: boolean) => void
  setOutScale: (scale: number) => void
  clear: () => void
}

const INITIAL: Omit<CropState, 'setSelection' | 'setOutputSize' | 'setSquareMode' | 'setOutScale' | 'clear'> = {
  selection: null,
  outputSize: null,
  squareMode: false,
  outScale: 1,
}

export const useCropStore = create<CropState>()((set) => ({
  ...INITIAL,
  setSelection: (selection) => set({ selection }),
  setOutputSize: (outputSize) => set({ outputSize }),
  setSquareMode: (squareMode) => set({ squareMode }),
  setOutScale: (outScale) => set({ outScale }),
  clear: () => set(INITIAL),
}))
