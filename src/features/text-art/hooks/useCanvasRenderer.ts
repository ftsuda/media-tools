import { useRef, useEffect } from 'react'
import type { RefObject } from 'react'
import type { MediaInfo } from '../../../shared/hooks/useMediaLoader'
import { useTextArtStore } from '../store/textArtStore'
import { drawOverlay, getLoadedImage } from '../utils/drawOverlay'
import { getHandlePositions, ROTATION_OFFSET } from './useOverlayHandles'
import type { SnapGuide } from './useSnapGuides'
import type { Overlay } from '../../../types'

export type OverlayBounds = { halfW: number; halfH: number }
export type OverlayBoundsMap = Map<string, OverlayBounds>

export interface UseCanvasRendererReturn {
  canvasRef: RefObject<HTMLCanvasElement | null>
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

// Draws blurred background + dark overlay + centered foreground for 9:16 portrait preset.
function drawBlurredBg(
  ctx: CanvasRenderingContext2D,
  media: HTMLImageElement | HTMLVideoElement,
  canvas: HTMLCanvasElement,
): void {
  const { mW, mH } = getMediaNativeDimensions(media)
  if (mW === 0 || mH === 0) return

  // Background: cover-fill the canvas with the media frame, blurred
  const bgScale = Math.max(canvas.width / mW, canvas.height / mH)
  const bgW = mW * bgScale
  const bgH = mH * bgScale

  ctx.save()
  ctx.filter = 'blur(24px)'
  ctx.drawImage(media as CanvasImageSource, (canvas.width - bgW) / 2, (canvas.height - bgH) / 2, bgW, bgH)
  ctx.restore()

  // Dark overlay to improve contrast against the foreground
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.4)'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.restore()

  // Foreground: contain-fit centered
  const fgScale = Math.min(canvas.width / mW, canvas.height / mH)
  const fgW = mW * fgScale
  const fgH = mH * fgScale
  ctx.drawImage(
    media as CanvasImageSource,
    (canvas.width - fgW) / 2,
    (canvas.height - fgH) / 2,
    fgW,
    fgH,
  )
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
      }
      if (video.readyState >= 1) {
        apply()
      } else {
        video.addEventListener('loadedmetadata', apply, { once: true })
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
    }
  }, [info, videoRef])

  useEffect(() => {
    if (!info) return

    function render() {
      const canvas = canvasRef.current
      const media = mediaElRef.current
      if (!canvas) {
        rafRef.current = requestAnimationFrame(render)
        return
      }
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        rafRef.current = requestAnimationFrame(render)
        return
      }

      const { overlays, selectedOverlayId, recordingState, blurredBgMode } =
        useTextArtStore.getState()

      // Sync canvas dimensions: 9:16 portrait when blurredBgMode, native otherwise
      if (media) {
        const { mW, mH } = getMediaNativeDimensions(media)
        if (mW > 0 && mH > 0) {
          let targetW = mW
          let targetH = mH
          if (blurredBgMode) {
            // Long side becomes the canvas height; width is forced to strict 9:16
            targetH = Math.max(mW, mH)
            targetW = Math.round(targetH * 9 / 16)
          }
          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW
            canvas.height = targetH
          }
        }
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height)

      if (media) {
        if (blurredBgMode) {
          drawBlurredBg(ctx, media, canvas)
        } else {
          ctx.drawImage(media as CanvasImageSource, 0, 0, canvas.width, canvas.height)
        }
      }
      const videoTime =
        media && 'currentTime' in media
          ? (media as HTMLVideoElement).currentTime
          : performance.now() / 1000
      for (const overlay of overlays) {
        drawOverlay(ctx, overlay, videoTime)
      }

      // Snap guides and selection box are hidden while recording
      if (recordingState === 'idle') {
        if (guidesRef?.current?.length) {
          drawGuides(ctx, guidesRef.current, canvas)
        }
        const selected = overlays.find((o) => o.id === selectedOverlayId)
        if (selected) {
          drawSelection(ctx, selected, canvas, boundsRef)
        }
      }

      rafRef.current = requestAnimationFrame(render)
    }

    rafRef.current = requestAnimationFrame(render)

    return () => {
      cancelAnimationFrame(rafRef.current)
    }
  }, [info, guidesRef, boundsRef])

  return { canvasRef }
}
