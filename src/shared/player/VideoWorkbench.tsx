import type { ReactNode } from 'react'
import { PlayerSurface } from './PlayerSurface'
import { PlayerTransport } from './PlayerTransport'
import { PlayerTimeline } from './PlayerTimeline'
import { useVideoShortcuts } from './useVideoShortcuts'
import { useSegmentPlayback } from './useSegmentPlayback'
import { useVideoPlayerContext } from './VideoPlayerProvider'
import { SegmentEditor } from '../components/SegmentEditor'
import type { SegmentsStoreHook } from './segmentsSlice'

/**
 * T140 — A composição pronta: superfície + transporte + barra única + editor
 * de trechos.
 *
 * A diferença entre as duas ferramentas virou configuração. O Frame Extractor
 * usa `surface="video"`; o TextArt usa `surface="canvas"` e entrega o próprio
 * canvas como filho, com o `<video>` oculto atrás dele.
 *
 * Precisa estar dentro de um `<VideoPlayerProvider>` — a página é quem o monta,
 * porque os controles de exportação ficam no painel lateral, fora daqui, e
 * também leem do contexto.
 */

interface VideoWorkbenchProps {
  segmentsStore: SegmentsStoreHook
  surface?: 'video' | 'canvas'
  /** Altura máxima do vídeo no modo `video`. */
  videoMaxHeight?: string
  /** Superfície própria da ferramenta, no modo `canvas`. */
  children?: ReactNode
  /**
   * Conteúdo abaixo do editor de trechos (ex.: controles de exportação). Fica
   * FORA da caixa rolante dos trechos: a lista pode crescer sem limite, e os
   * controles de exportação não podem sumir abaixo da dobra por causa dela.
   */
  footer?: ReactNode
}

export function VideoWorkbench({
  segmentsStore,
  surface = 'video',
  videoMaxHeight,
  children,
  footer,
}: VideoWorkbenchProps) {
  const controller = useVideoPlayerContext()
  const segments = segmentsStore((s) => s.segments)
  const markSegment = segmentsStore((s) => s.markSegment)
  const markSegmentStart = segmentsStore((s) => s.markSegmentStart)
  const markSegmentEnd = segmentsStore((s) => s.markSegmentEnd)
  const playback = useSegmentPlayback(controller)

  useVideoShortcuts(controller, {
    markSegment: (time) => markSegment(time, controller.duration),
    markStart: markSegmentStart,
    markEnd: markSegmentEnd,
  })

  return (
    <>
      <PlayerSurface surface={surface} maxHeight={videoMaxHeight}>
        {children}
      </PlayerSurface>

      <div className="flex-shrink-0 d-flex flex-column gap-2 mt-2">
        <PlayerTimeline segments={segments} />
        {controller.hasVideo && <PlayerTransport />}

        <div className="border rounded p-2 overflow-auto" style={{ maxHeight: 260 }}>
          <p className="small text-secondary mb-2">Trechos</p>
          <SegmentEditor
            segmentsStore={segmentsStore}
            getCurrentTime={controller.time.get}
            duration={controller.duration}
            playback={controller.hasVideo ? playback : undefined}
          />
        </div>

        {footer && (
          <div className="border rounded p-2 flex-shrink-0 d-flex flex-column gap-3">{footer}</div>
        )}
      </div>
    </>
  )
}
