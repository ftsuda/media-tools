import { useRef, useEffect, useLayoutEffect, useState } from 'react'
import type { RefObject } from 'react'
import type { MediaInfo } from '../../../shared/hooks/useMediaLoader'
import { useCropStore } from '../store/cropStore'
import type { CropSelection } from '../../../types'
import { drawThirdsGrid } from '../utils/drawThirdsGrid'
import { buildFilter } from '../utils/buildFilter'

export interface UseCropCanvasReturn {
  canvasRef: RefObject<HTMLCanvasElement | null>
  displayWidth: number
  displayHeight: number
  dispRatio: number
}

const MAX_W = 1400
const MAX_H = 900
const HANDLE_HALF = 7

const HANDLE_FRACTIONS = [
  [0, 0], [0.5, 0], [1, 0],
  [0, 0.5],         [1, 0.5],
  [0, 1], [0.5, 1], [1, 1],
] as const

function drawSelectionOverlay(
  ctx: CanvasRenderingContext2D,
  sel: CropSelection,
  cw: number,
  ch: number,
): void {
  const x = sel.x * cw
  const y = sel.y * ch
  const w = sel.width * cw
  const h = sel.height * ch

  ctx.fillStyle = 'rgba(0,0,0,0.58)'
  ctx.fillRect(0, 0, cw, y)
  ctx.fillRect(0, y + h, cw, ch - y - h)
  ctx.fillRect(0, y, x, h)
  ctx.fillRect(x + w, y, cw - x - w, h)

  ctx.save()
  ctx.strokeStyle = 'rgba(255,255,255,0.2)'
  ctx.lineWidth = 1
  drawThirdsGrid(ctx, sel, { width: cw, height: ch })
  ctx.restore()

  ctx.save()
  ctx.strokeStyle = 'rgba(255,255,255,0.88)'
  ctx.lineWidth = 1.5
  ctx.setLineDash([7, 4])
  ctx.strokeRect(x + 0.5, y + 0.5, w, h)
  ctx.restore()

  ctx.save()
  ctx.setLineDash([])
  for (const [hx, hy] of HANDLE_FRACTIONS) {
    const hcx = x + w * hx
    const hcy = y + h * hy
    ctx.fillStyle = '#00d4ff'
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 1.5
    ctx.fillRect(hcx - HANDLE_HALF, hcy - HANDLE_HALF, HANDLE_HALF * 2, HANDLE_HALF * 2)
    ctx.strokeRect(hcx - HANDLE_HALF, hcy - HANDLE_HALF, HANDLE_HALF * 2, HANDLE_HALF * 2)
  }
  ctx.restore()
}

export function useCropCanvas(info: MediaInfo | null): UseCropCanvasReturn {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const imgRef = useRef<HTMLImageElement | null>(null)
  const [displayWidth, setDisplayWidth] = useState(0)
  const [displayHeight, setDisplayHeight] = useState(0)
  const [dispRatio, setDispRatio] = useState(1)
  const selection = useCropStore((s) => s.selection)
  const adjustments = useCropStore((s) => s.adjustments)

  useEffect(() => {
    if (!info || info.type !== 'image') {
      imgRef.current = null
      return
    }
    const img = new Image()
    img.onload = () => {
      const ratio = Math.min(MAX_W / img.naturalWidth, MAX_H / img.naturalHeight, 1)
      imgRef.current = img
      setDisplayWidth(Math.round(img.naturalWidth * ratio))
      setDisplayHeight(Math.round(img.naturalHeight * ratio))
      setDispRatio(ratio)
    }
    img.src = info.url
    return () => { imgRef.current = null }
  }, [info])

  useLayoutEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || displayWidth === 0 || displayHeight === 0) return
    canvas.width = displayWidth
    canvas.height = displayHeight
  }, [displayWidth, displayHeight])

  useLayoutEffect(() => {
    const img = imgRef.current
    const canvas = canvasRef.current
    if (!img || !canvas || displayWidth === 0 || displayHeight === 0) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.filter = buildFilter(adjustments)
    ctx.drawImage(img, 0, 0, displayWidth, displayHeight)
    ctx.filter = 'none'
    if (selection) drawSelectionOverlay(ctx, selection, displayWidth, displayHeight)
  }, [displayWidth, displayHeight, selection, adjustments])

  return { canvasRef, displayWidth, displayHeight, dispRatio }
}
