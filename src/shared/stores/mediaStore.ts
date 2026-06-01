import { create } from 'zustand'
import type { MediaType, MediaDimensions } from '../../types'

export type SourceTool = 'frames' | 'crop' | 'textart'

interface MediaState {
  file: File | null
  url: string
  mediaType: MediaType | null
  dimensions: MediaDimensions | null
  duration: number | null
  sourceTool: SourceTool | null
  setMedia: (
    file: File,
    url: string,
    mediaType: MediaType,
    dimensions?: MediaDimensions,
    duration?: number,
  ) => void
  setSourceTool: (tool: SourceTool) => void
  clear: () => void
}

const INITIAL: Omit<MediaState, 'setMedia' | 'setSourceTool' | 'clear'> = {
  file: null,
  url: '',
  mediaType: null,
  dimensions: null,
  duration: null,
  sourceTool: null,
}

export const useMediaStore = create<MediaState>()((set) => ({
  ...INITIAL,
  setMedia: (file, url, mediaType, dimensions, duration) =>
    set({ file, url, mediaType, dimensions: dimensions ?? null, duration: duration ?? null }),
  setSourceTool: (tool) => set({ sourceTool: tool }),
  clear: () => set(INITIAL),
}))
