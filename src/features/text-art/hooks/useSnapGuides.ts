import type { Overlay } from '../../../types'

const SNAP_THRESHOLD = 8

interface CanvasSize { width: number; height: number }

export interface SnapGuide {
  orientation: 'horizontal' | 'vertical'
  position: number
  source: 'canvas-center' | 'canvas-edge' | 'overlay-align'
}

export function useSnapGuides(canvasSize: CanvasSize) {
  function getGuides(overlay: Overlay, allOverlays: Overlay[]): SnapGuide[] {
    const guides: SnapGuide[] = []
    const cx = canvasSize.width / 2
    const cy = canvasSize.height / 2

    // Canvas center guides
    if (Math.abs(overlay.x - cx) <= SNAP_THRESHOLD) {
      guides.push({ orientation: 'vertical', position: cx, source: 'canvas-center' })
    }
    if (Math.abs(overlay.y - cy) <= SNAP_THRESHOLD) {
      guides.push({ orientation: 'horizontal', position: cy, source: 'canvas-center' })
    }

    // Canvas edge guides
    if (Math.abs(overlay.x) <= SNAP_THRESHOLD || Math.abs(overlay.x - canvasSize.width) <= SNAP_THRESHOLD) {
      guides.push({ orientation: 'vertical', position: overlay.x < cx ? 0 : canvasSize.width, source: 'canvas-edge' })
    }
    if (Math.abs(overlay.y) <= SNAP_THRESHOLD || Math.abs(overlay.y - canvasSize.height) <= SNAP_THRESHOLD) {
      guides.push({ orientation: 'horizontal', position: overlay.y < cy ? 0 : canvasSize.height, source: 'canvas-edge' })
    }

    // Alignment with other overlays
    for (const other of allOverlays) {
      if (other.id === overlay.id) continue
      if (Math.abs(overlay.x - other.x) <= SNAP_THRESHOLD) {
        guides.push({ orientation: 'vertical', position: other.x, source: 'overlay-align' })
      }
      if (Math.abs(overlay.y - other.y) <= SNAP_THRESHOLD) {
        guides.push({ orientation: 'horizontal', position: other.y, source: 'overlay-align' })
      }
    }

    return guides
  }

  return { getGuides }
}
