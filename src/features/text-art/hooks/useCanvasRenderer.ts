import { useRef, useEffect, useCallback } from 'react'
import type { RefObject } from 'react'
import type { MediaInfo } from '../../../shared/hooks/useMediaLoader'
import { useTextArtStore } from '../store/textArtStore'
import { useExportStore } from '../../../shared/stores/exportStore'
import { drawOverlay, getLoadedImage, subscribeImageLoads } from '../utils/drawOverlay'
import { drawBlurredBg, mediaDrawable, portraitSize } from '../utils/drawBlurredBg'
import { stillPreviewTime } from '../utils/stillTimeline'
import { getHandlePositions, ROTATION_OFFSET } from './useOverlayHandles'
import type { SnapGuide } from './useSnapGuides'
import type { Overlay } from '../../../types'

export type OverlayBounds = { halfW: number; halfH: number }
export type OverlayBoundsMap = Map<string, OverlayBounds>

export interface UseCanvasRendererReturn {
  canvasRef: RefObject<HTMLCanvasElement | null>
  /**
   * Mídia carregada (`<img>` ou `<video>`). A exportação de imagem estática
   * precisa dela para desenhar o mesmo quadro N vezes (T129).
   */
  mediaRef: RefObject<HTMLImageElement | HTMLVideoElement | null>
  /**
   * Pede um redesenho a quem mudou algo que o desenho lê e que não passa por
   * store nenhum — hoje só as guias de alinhamento, apagadas no `mouseup`
   * (T144). Coalescido: várias chamadas no mesmo quadro produzem um desenho.
   */
  requestRedraw: () => void
}

// Re-export so other modules don't need to import from drawOverlay directly
export { getHandlePositions, getLoadedImage }

// Measures the actual rendered half-width / half-height of an overlay.
// Must be called with the ctx font already set to the overlay's font.
function measureOverlayBounds(
  ctx: CanvasRenderingContext2D,
  overlay: Overlay,
): OverlayBounds {
  if (overlay.type === 'text') {
    const style = `${overlay.italic ? 'italic ' : ''}${overlay.bold ? 'bold ' : ''}${overlay.fontSize}px ${overlay.fontFamily}`
    ctx.font = style
    const lines = overlay.content.split('\n')
    const w = Math.max(...lines.map((l) => ctx.measureText(l).width))
    const lineHeight = overlay.fontSize * 1.2
    const h = lineHeight * lines.length
    return { halfW: w / 2, halfH: h / 2 }
  }
  if (overlay.type === 'emoji') {
    const s = overlay.fontSize
    return { halfW: s / 2, halfH: s / 2 }
  }
  // image
  const img = getLoadedImage(overlay.src)
  if (img) {
    return {
      halfW: (img.naturalWidth * overlay.scale) / 2,
      halfH: (img.naturalHeight * overlay.scale) / 2,
    }
  }
  return { halfW: 50 * overlay.scale, halfH: 50 * overlay.scale }
}

function drawSelection(
  ctx: CanvasRenderingContext2D,
  overlay: Overlay,
  canvas: HTMLCanvasElement,
  boundsRef: RefObject<OverlayBoundsMap> | undefined,
): void {
  const { halfW, halfH } = measureOverlayBounds(ctx, overlay)

  // Write measured bounds so the interaction hook can read handle positions
  boundsRef?.current?.set(overlay.id, { halfW, halfH })

  const rad = (overlay.rotation * Math.PI) / 180
  const hr = Math.max(ROTATION_OFFSET * 0.3, canvas.width / 80)
  const lw = Math.max(1.5, canvas.width / 500)
  const dashLen = Math.max(5, canvas.width / 150)
  const dashGap = Math.max(3, canvas.width / 250)

  ctx.save()
  ctx.translate(overlay.x, overlay.y)
  ctx.rotate(rad)

  // Dashed bounding box matching actual rendered size
  ctx.strokeStyle = 'rgba(0,212,255,0.9)'
  ctx.lineWidth = lw
  ctx.setLineDash([dashLen, dashGap])
  ctx.strokeRect(-halfW, -halfH, halfW * 2, halfH * 2)
  ctx.setLineDash([])

  // Resize handle at bottom-right corner
  ctx.fillStyle = '#ffffff'
  ctx.strokeStyle = 'rgba(0,212,255,0.9)'
  ctx.lineWidth = lw
  ctx.beginPath()
  ctx.arc(halfW, halfH, hr, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()

  // Rotation stem from top-center to rotation handle
  const rotY = -(halfH + ROTATION_OFFSET)
  ctx.strokeStyle = 'rgba(0,212,255,0.7)'
  ctx.lineWidth = lw
  ctx.beginPath()
  ctx.moveTo(0, -halfH)
  ctx.lineTo(0, rotY)
  ctx.stroke()

  // Rotation handle above top-center
  ctx.fillStyle = '#ffffff'
  ctx.strokeStyle = 'rgba(0,212,255,0.9)'
  ctx.beginPath()
  ctx.arc(0, rotY, hr, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()

  ctx.restore()
}

// Returns the native dimensions of any media element (image or video).
function getMediaNativeDimensions(
  media: HTMLImageElement | HTMLVideoElement,
): { mW: number; mH: number } {
  if ('videoWidth' in media) {
    return {
      mW: (media as HTMLVideoElement).videoWidth,
      mH: (media as HTMLVideoElement).videoHeight,
    }
  }
  return { mW: media.naturalWidth, mH: media.naturalHeight }
}

function drawGuides(
  ctx: CanvasRenderingContext2D,
  guides: SnapGuide[],
  canvas: HTMLCanvasElement,
): void {
  if (guides.length === 0) return
  ctx.save()
  ctx.lineWidth = Math.max(1, canvas.width / 600)
  ctx.setLineDash([Math.max(4, canvas.width / 200), Math.max(3, canvas.width / 260)])
  for (const g of guides) {
    ctx.strokeStyle =
      g.source === 'canvas-center' ? 'rgba(255,140,0,0.85)' : 'rgba(0,212,255,0.65)'
    ctx.beginPath()
    if (g.orientation === 'horizontal') {
      ctx.moveTo(0, g.position)
      ctx.lineTo(canvas.width, g.position)
    } else {
      ctx.moveTo(g.position, 0)
      ctx.lineTo(g.position, canvas.height)
    }
    ctx.stroke()
  }
  ctx.setLineDash([])
  ctx.restore()
}

export function useCanvasRenderer(
  info: MediaInfo | null,
  videoRef?: RefObject<HTMLVideoElement | null>,
  guidesRef?: RefObject<SnapGuide[]>,
  boundsRef?: RefObject<OverlayBoundsMap>,
): UseCanvasRendererReturn {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const mediaElRef = useRef<HTMLImageElement | HTMLVideoElement | null>(null)
  const rafRef = useRef(0)
  const drawRef = useRef<() => void>(() => {})

  // Um desenho por quadro, no máximo. `drawRef` é lido só na hora de desenhar,
  // o que mantém esta função estável — ela é entregue a quem chama o hook.
  const requestRedraw = useCallback(() => {
    if (rafRef.current) return
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0
      drawRef.current()
    })
  }, [])

  useEffect(() => {
    if (!info) return

    if (info.type === 'image') {
      const img = new Image()
      img.onload = () => {
        mediaElRef.current = img
        const canvas = canvasRef.current
        if (canvas) {
          canvas.width = img.naturalWidth
          canvas.height = img.naturalHeight
        }
        requestRedraw()
      }
      img.src = info.url
    } else if (videoRef?.current) {
      const video = videoRef.current
      const apply = () => {
        mediaElRef.current = video
        const canvas = canvasRef.current
        if (canvas) {
          canvas.width = video.videoWidth
          canvas.height = video.videoHeight
        }
        requestRedraw()
      }
      if (video.readyState >= 1) {
        apply()
      } else {
        video.addEventListener('loadedmetadata', apply, { once: true })
      }
      // `loadedmetadata` traz as dimensões, não os pixels: desenhar aí ainda
      // pinta um quadro vazio. Antes o laço redesenhava até os dados chegarem;
      // agora o primeiro quadro decodificado é quem avisa (T144)
      video.addEventListener('loadeddata', requestRedraw)
      video.addEventListener('seeked', requestRedraw)
      return () => {
        video.removeEventListener('loadedmetadata', apply)
        video.removeEventListener('loadeddata', requestRedraw)
        video.removeEventListener('seeked', requestRedraw)
      }
    } else {
      const video = document.createElement('video')
      video.src = info.url
      video.muted = true
      video.onloadedmetadata = () => {
        mediaElRef.current = video
        const canvas = canvasRef.current
        if (canvas) {
          canvas.width = video.videoWidth
          canvas.height = video.videoHeight
        }
      }
      // Este vídeo nunca é reproduzido: só há quadro a desenhar quando os
      // dados chegam, e é aí que vale pedir o desenho
      video.onloadeddata = requestRedraw
    }
  }, [info, videoRef, requestRedraw])

  useEffect(() => {
    if (!info) return

    const isStill = info.type === 'image'

    function render() {
      const canvas = canvasRef.current
      const media = mediaElRef.current
      if (!canvas) return
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      const { overlays, selectedOverlayId, blurredBgMode, segments, stillDuration } =
        useTextArtStore.getState()
      const exportStatus = useExportStore.getState().status

      // Sync canvas dimensions: 9:16 portrait when blurredBgMode, native otherwise
      if (media) {
        const { mW, mH } = getMediaNativeDimensions(media)
        if (mW > 0 && mH > 0) {
          const { width: targetW, height: targetH } = blurredBgMode
            ? portraitSize(mW, mH)
            : { width: mW, height: mH }
          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW
            canvas.height = targetH
          }
        }
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height)

      if (media) {
        if (blurredBgMode) {
          drawBlurredBg(ctx, mediaDrawable(media), canvas.width, canvas.height)
        } else {
          ctx.drawImage(media as CanvasImageSource, 0, 0, canvas.width, canvas.height)
        }
      }
      // O tempo dos overlays é o da FONTE. Com vídeo, é a posição do vídeo;
      // com imagem estática, é o trecho declarado percorrido em laço — o
      // mesmo intervalo que a exportação percorre, e não mais um contador de
      // tempo de parede que só cresce (T129b)
      const videoTime =
        media && 'currentTime' in media
          ? (media as HTMLVideoElement).currentTime
          : stillPreviewTime(performance.now() / 1000, segments, stillDuration)
      for (const overlay of overlays) {
        drawOverlay(ctx, overlay, videoTime)
      }

      // Guias e caixa de seleção somem durante a exportação
      if (exportStatus !== 'exporting') {
        if (guidesRef?.current?.length) {
          drawGuides(ctx, guidesRef.current, canvas)
        }
        const selected = overlays.find((o) => o.id === selectedOverlayId)
        if (selected) {
          drawSelection(ctx, selected, canvas, boundsRef)
        }
      }

      // O único desenho que ainda se auto-alimenta: sobre imagem estática o
      // tempo dos overlays vem do relógio, não da mídia, então nada avisaria
      // que a próxima fase da animação chegou. Sem overlay animado, para.
      if (isStill && overlays.some((o) => o.animation)) requestRedraw()
    }

    drawRef.current = render

    // T144 — as fontes de invalidação. Fora delas, nada muda no que é
    // desenhado, e desenhar de novo seria repetir o mesmo quadro.
    const unsubscribeOverlays = useTextArtStore.subscribe(requestRedraw)
    const unsubscribeExport = useExportStore.subscribe((state, prev) => {
      // O progresso muda dezenas de vezes durante a exportação e não altera o
      // desenho; só a entrada e a saída de `exporting` escondem a seleção
      if (state.status !== prev.status) requestRedraw()
    })
    const unsubscribeImages = subscribeImageLoads(requestRedraw)

    // Vídeo: um desenho por quadro apresentado — inclusive o quadro que chega
    // depois de uma busca com o vídeo pausado (DT-020)
    const video = isStill ? null : (videoRef?.current ?? null)
    let cancelled = false
    let frameHandle = 0
    if (video?.requestVideoFrameCallback) {
      const onFrame = () => {
        if (cancelled) return
        render()
        frameHandle = video.requestVideoFrameCallback(onFrame)
      }
      frameHandle = video.requestVideoFrameCallback(onFrame)
    }

    requestRedraw()

    return () => {
      cancelled = true
      unsubscribeOverlays()
      unsubscribeExport()
      unsubscribeImages()
      if (frameHandle && video?.cancelVideoFrameCallback) {
        video.cancelVideoFrameCallback(frameHandle)
      }
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = 0
      }
    }
  }, [info, videoRef, guidesRef, boundsRef, requestRedraw])

  return { canvasRef, mediaRef: mediaElRef, requestRedraw }
}
