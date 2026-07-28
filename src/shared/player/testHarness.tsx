import { vi } from 'vitest'
import { create } from 'zustand'
import { createTimeSource } from './timeSource'
import { createSegmentsSlice, type SegmentsSlice } from './segmentsSlice'
import { VideoPlayerProvider } from './VideoPlayerProvider'
import type { VideoController } from './useVideoController'
import type { ReactNode } from 'react'

/**
 * Dublês para os testes dos componentes do player: eles consomem o contexto,
 * não o elemento — montar um `<video>` de verdade só acrescentaria ruído.
 */

export function makeController(overrides: Partial<VideoController> = {}): VideoController {
  return {
    videoRef: { current: null },
    url: 'blob:test',
    hasVideo: true,
    time: createTimeSource(0),
    duration: 10,
    isPlaying: false,
    isMuted: false,
    isReversing: false,
    fps: 25,
    detectedFps: null,
    isDetecting: false,
    setFps: vi.fn(),
    play: vi.fn(),
    pause: vi.fn(),
    togglePlay: vi.fn(),
    seek: vi.fn(),
    toggleMute: vi.fn(),
    stepForward: vi.fn(),
    stepBackward: vi.fn(),
    toggleReverse: vi.fn(),
    ...overrides,
  }
}

export function withPlayer(controller: VideoController, children: ReactNode) {
  return <VideoPlayerProvider controller={controller}>{children}</VideoPlayerProvider>
}

/** Store isolado com a fatia de trechos, para os testes que precisam de um. */
export function makeSegmentsStore() {
  return create<SegmentsSlice>()((set, get) => createSegmentsSlice(set, get))
}
