import { create } from 'zustand'
import type { CropSelection, MediaDimensions } from '../../../types'
import { DEFAULT_ADJUSTMENTS, type ImageAdjustments } from '../utils/buildFilter'

interface CropState {
  selection: CropSelection | null
  outputSize: MediaDimensions | null
  squareMode: boolean
  outScale: number
  adjustments: ImageAdjustments
  setSelection: (selection: CropSelection | null) => void
  setOutputSize: (size: MediaDimensions) => void
  setSquareMode: (enabled: boolean) => void
  setOutScale: (scale: number) => void
  setAdjustments: (adjustments: Partial<ImageAdjustments>) => void
  resetAdjustments: () => void
  clear: () => void
}

const INITIAL: Omit<
  CropState,
  'setSelection' | 'setOutputSize' | 'setSquareMode' | 'setOutScale' | 'setAdjustments' | 'resetAdjustments' | 'clear'
> = {
  selection: null,
  outputSize: null,
  squareMode: false,
  outScale: 1,
  adjustments: DEFAULT_ADJUSTMENTS,
}

export const useCropStore = create<CropState>()((set) => ({
  ...INITIAL,
  setSelection: (selection) => set({ selection }),
  setOutputSize: (outputSize) => set({ outputSize }),
  setSquareMode: (squareMode) => set({ squareMode }),
  setOutScale: (outScale) => set({ outScale }),
  setAdjustments: (adjustments) =>
    set((state) => ({ adjustments: { ...state.adjustments, ...adjustments } })),
  resetAdjustments: () => set({ adjustments: DEFAULT_ADJUSTMENTS }),
  clear: () => set(INITIAL),
}))
