/**
 * Núcleo de exportação offline de trechos (FASE 11 — DT-015, DT-016, DT-017).
 *
 * Sem React, sem gravador de mídia, sem reprodução em tempo real: recebe o
 * arquivo e os trechos marcados, decodifica só o que foi pedido e escreve um
 * contêiner novo com timestamps próprios.
 *
 *   const support = await checkExportSupport(file)
 *   if (support.supported) {
 *     const clip = await exportClip({ file, segments, onProgress, signal })
 *     downloadBlob(clip.blob, clip.fileName)
 *   }
 */

export { ExportError, isExportError } from './types'
export type {
  ExportErrorCode,
  DrawableFrame,
  VideoSampleStream,
  VideoFrameTarget,
  AudioBufferStream,
  AudioBufferTarget,
  WrappedAudio,
  ProgressCallback,
} from './types'

export { openMediaInput, FALLBACK_FPS } from './openMediaInput'
export type { MediaInput } from './openMediaInput'

export { buildTimeline } from './buildTimeline'
export type { Timeline, TimelineChunk } from './buildTimeline'

export { effectiveSegments } from './effectiveSegments'

export { passthroughComposer, resolveOutputSize, evenDimension } from './composer'
export type { FrameComposer, FrameContext, Dimensions } from './composer'

export { exportClipVideo } from './exportClipVideo'
export type { ExportClipVideoOptions } from './exportClipVideo'

export { exportClipAudio } from './exportClipAudio'
export type { ExportClipAudioOptions, AudioBufferInit } from './exportClipAudio'

export { selectOutputFormat } from './selectOutputFormat'
export type { ClipFormat, FormatChoice, FormatParams, EncoderProbe } from './selectOutputFormat'

export { checkExportSupport, checkEncoderSupport } from './checkExportSupport'
export type { ExportSupport, SourceInfo } from './checkExportSupport'

export { useExportSupport } from './useExportSupport'
export type { UseExportSupportReturn } from './useExportSupport'

export { exportClip } from './exportClip'
export type {
  ExportClipOptions,
  ExportClipResult,
  ExportDeps,
  ClipOutput,
  OutputSpec,
  ClipCanvas,
  StillSource,
} from './exportClip'

export { useClipExport } from './useClipExport'
export type { ClipExportRequest, UseClipExportOptions, UseClipExportReturn } from './useClipExport'

export { describeExportError } from './describeExportError'
