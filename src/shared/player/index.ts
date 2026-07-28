/**
 * Player unificado (FASE 13 — DT-018, DT-019, DT-020).
 *
 * Um dono do elemento (`useVideoController`), publicado por contexto, e uma
 * composição pronta (`VideoWorkbench`) que as duas ferramentas configuram por
 * prop em vez de reconstruírem cada uma a sua.
 *
 *   const controller = useVideoController({ url })
 *   <VideoPlayerProvider controller={controller}>
 *     <VideoWorkbench segmentsStore={useMinhaStore} />
 *   </VideoPlayerProvider>
 */

export { useVideoController, DEFAULT_FPS } from './useVideoController'
export type { VideoController, UseVideoControllerOptions } from './useVideoController'

export { createTimeSource } from './timeSource'
export type { TimeSource } from './timeSource'

export {
  VideoPlayerProvider,
  useVideoPlayerContext,
  useOptionalVideoPlayerContext,
  usePlayerTime,
} from './VideoPlayerProvider'

export { PlayerSurface } from './PlayerSurface'
export { PlayerTransport } from './PlayerTransport'
export { PlayerTimeline } from './PlayerTimeline'
export { VideoWorkbench } from './VideoWorkbench'

export { useVideoShortcuts } from './useVideoShortcuts'
export type { VideoShortcutHandlers } from './useVideoShortcuts'

export { useSegmentPlayback } from './useSegmentPlayback'
export type { SegmentPlayback } from './useSegmentPlayback'

export {
  createSegmentsSlice,
  EMPTY_DRAFT,
  INVALID_SEGMENT_MESSAGE,
} from './segmentsSlice'
export type { SegmentsSlice, SegmentDraft, SegmentsStoreHook } from './segmentsSlice'
