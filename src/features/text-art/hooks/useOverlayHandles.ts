import { useRef } from 'react'
import type { RefObject } from 'react'
import type { Overlay } from '../../../types'
import { getLoadedImage } from '../utils/drawOverlay'

export const HANDLE_RADIUS = 10
export const ROTATION_OFFSET = 40

export interface HandleInfo {
  type: 'resize' | 'rotate'
  x: number
  y: number
}

export function normalizeAngle(deg: number): number {
  let a = deg % 360
  if (a > 180) a -= 360
  if (a < -180) a += 360
  return a
}

export function getOverlayHalfSize(overlay: Overlay): number {
  if (overlay.type === 'image') {
    const img = getLoadedImage(overlay.src)
    if (img) return Math.max(img.naturalWidth, img.naturalHeight) * overlay.scale / 2
    return 50 * overlay.scale
  }
  return overlay.fontSize / 2
}

// Transforms local coords (lx, ly) to world coords given overlay center and rotation.
// Canvas rotation matrix: world = center + rotate(rad) * local
//   world_x = cx + lx*cos(rad) - ly*sin(rad)
//   world_y = cy + lx*sin(rad) + ly*cos(rad)
function localToWorld(
  cx: number, cy: number, rad: number,
  lx: number, ly: number,
): { x: number; y: number } {
  return {
    x: cx + lx * Math.cos(rad) - ly * Math.sin(rad),
    y: cy + lx * Math.sin(rad) + ly * Math.cos(rad),
  }
}

export function getHandlePositions(
  overlay: Overlay,
  bounds?: { halfW: number; halfH: number },
): HandleInfo[] {
  const rad = (overlay.rotation * Math.PI) / 180
  const fallback = getOverlayHalfSize(overlay)
  const halfW = bounds?.halfW ?? fallback
  const halfH = bounds?.halfH ?? fallback

  // Resize: bottom-right corner (halfW, halfH) in local space
  const resize = localToWorld(overlay.x, overlay.y, rad, halfW, halfH)

  // Rotate: above top-center (0, -(halfH + ROTATION_OFFSET)) in local space
  const rotate = localToWorld(overlay.x, overlay.y, rad, 0, -(halfH + ROTATION_OFFSET))

  return [
    { type: 'resize', ...resize },
    { type: 'rotate', ...rotate },
  ]
}

export function hitTestHandle(
  point: { x: number; y: number },
  handles: HandleInfo[],
  radius = HANDLE_RADIUS * 2,
): HandleInfo | null {
  for (const h of handles) {
    const dx = point.x - h.x
    const dy = point.y - h.y
    if (dx * dx + dy * dy <= radius * radius) return h
  }
  return null
}

export function useOverlayHandles(_canvasRef: RefObject<HTMLCanvasElement | null>) {
  const draggingHandle = useRef<{ type: 'resize' | 'rotate'; overlayId: string } | null>(null)
  return { getHandlePositions, hitTestHandle, draggingHandle, HANDLE_RADIUS }
}
