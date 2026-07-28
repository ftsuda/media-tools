import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'
import { useTextArtStore } from '../store/textArtStore'
import type { Overlay } from '../../../types'
import {
  getHandlePositions,
  hitTestHandle,
  getOverlayHalfSize,
  normalizeAngle,
  HANDLE_RADIUS,
} from './useOverlayHandles'
import type { SnapGuide } from './useSnapGuides'
import type { OverlayBoundsMap } from './useCanvasRenderer'

const SNAP_THRESHOLD = 8  // canvas units

type DragState = {
  type: 'body' | 'resize' | 'rotate'
  id: string
  startX: number
  startY: number
  origOverlay: Overlay
}

function toCanvasCoords(
  e: MouseEvent,
  canvas: HTMLCanvasElement,
): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect()
  const scaleX = canvas.width / rect.width
  const scaleY = canvas.height / rect.height
  return {
    x: (e.clientX - rect.left) * scaleX,
    y: (e.clientY - rect.top) * scaleY,
  }
}

function hitTestOverlay(overlay: Overlay, x: number, y: number): boolean {
  const size = Math.max(HANDLE_RADIUS * 2, getOverlayHalfSize(overlay))
  const dx = x - overlay.x
  const dy = y - overlay.y
  return dx * dx + dy * dy <= size * size
}

function computeSnap(
  id: string,
  x: number,
  y: number,
  canvas: HTMLCanvasElement,
): { x: number; y: number; guides: SnapGuide[] } {
  const cx = canvas.width / 2
  const cy = canvas.height / 2
  let nx = x
  let ny = y
  const guides: SnapGuide[] = []

  if (Math.abs(nx - cx) <= SNAP_THRESHOLD) {
    nx = cx
    guides.push({ orientation: 'vertical', position: cx, source: 'canvas-center' })
  }
  if (Math.abs(ny - cy) <= SNAP_THRESHOLD) {
    ny = cy
    guides.push({ orientation: 'horizontal', position: cy, source: 'canvas-center' })
  }

  for (const other of useTextArtStore.getState().overlays) {
    if (other.id === id) continue
    if (Math.abs(nx - other.x) <= SNAP_THRESHOLD) {
      nx = other.x
      guides.push({ orientation: 'vertical', position: other.x, source: 'overlay-align' })
    }
    if (Math.abs(ny - other.y) <= SNAP_THRESHOLD) {
      ny = other.y
      guides.push({ orientation: 'horizontal', position: other.y, source: 'overlay-align' })
    }
  }

  return { x: nx, y: ny, guides }
}

export function useCanvasInteraction(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  guidesRef?: RefObject<SnapGuide[]>,
  boundsRef?: RefObject<OverlayBoundsMap>,
  /**
   * T144 — Pedido de redesenho. Arrastar já redesenha, porque cada movimento
   * escreve no store; soltar o mouse não escreve em nada, e sem este aviso as
   * guias ficariam na tela até a próxima mudança.
   */
  onRedraw?: () => void,
) {
  const dragging = useRef<DragState | null>(null)

  // No deps array: runs after every render so the effect re-attaches once the
  // canvas mounts (canvasRef.current is null on the first render before media loads).
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const store = useTextArtStore.getState

    function getOverlays() { return store().overlays }
    function getSelected() { return store().selectedOverlayId }

    // Hit radius for handles, scaled to canvas resolution
    const handleHitR = Math.max(HANDLE_RADIUS * 2, canvas.width / 40)

    function onDblClick(e: MouseEvent) {
      const { x, y } = toCanvasCoords(e, canvas!)
      const hit = getOverlays().find((o) => hitTestOverlay(o, x, y))
      if (hit) return

      store().addOverlay({
        type: 'text',
        content: 'Texto',
        x,
        y,
        rotation: 0,
        opacity: 1,
        fontSize: 48,
        fontFamily: 'Arial',
        color: '#ffffff',
        bold: false,
        italic: false,
      })
    }

    function onMouseDown(e: MouseEvent) {
      const { x, y } = toCanvasCoords(e, canvas!)

      // Check handle hit on selected overlay first
      const selectedId = getSelected()
      if (selectedId) {
        const sel = getOverlays().find((o) => o.id === selectedId)
        if (sel) {
          const bounds = boundsRef?.current?.get(selectedId)
          const handles = getHandlePositions(sel, bounds)
          const hit = hitTestHandle({ x, y }, handles, handleHitR)
          if (hit) {
            dragging.current = {
              type: hit.type,
              id: selectedId,
              startX: x,
              startY: y,
              origOverlay: { ...sel } as Overlay,
            }
            return
          }
        }
      }

      // Check overlay body
      const hitOverlay = getOverlays().find((o) => hitTestOverlay(o, x, y))
      if (!hitOverlay) {
        store().selectOverlay(null)
        return
      }
      store().selectOverlay(hitOverlay.id)
      dragging.current = {
        type: 'body',
        id: hitOverlay.id,
        startX: x,
        startY: y,
        origOverlay: { ...hitOverlay } as Overlay,
      }
    }

    function onMouseMove(e: MouseEvent) {
      if (!dragging.current) return
      const { x, y } = toCanvasCoords(e, canvas!)
      const { type, id, origOverlay, startX, startY } = dragging.current

      if (type === 'rotate') {
        // Angle from overlay center to mouse position; 0° = above center
        const dx = x - origOverlay.x
        const dy = origOverlay.y - y  // flip: canvas Y goes down
        let angle = Math.atan2(dx, dy) * (180 / Math.PI)
        if (e.shiftKey) angle = Math.round(angle / 15) * 15
        store().updateOverlay(id, { rotation: normalizeAngle(angle) })
        return
      }

      if (type === 'resize') {
        const stored = boundsRef?.current?.get(id)
        const halfW = stored?.halfW ?? getOverlayHalfSize(origOverlay)
        const halfH = stored?.halfH ?? getOverlayHalfSize(origOverlay)
        const origDist = Math.sqrt(halfW * halfW + halfH * halfH)
        const dx = x - origOverlay.x
        const dy = y - origOverlay.y
        const curDist = Math.sqrt(dx * dx + dy * dy)
        const factor = Math.max(0.05, curDist / origDist)

        if (origOverlay.type === 'text' || origOverlay.type === 'emoji') {
          store().updateOverlay(id, {
            fontSize: Math.max(8, Math.round(origOverlay.fontSize * factor)),
          })
        } else if (origOverlay.type === 'image') {
          store().updateOverlay(id, {
            scale: Math.max(0.05, origOverlay.scale * factor),
          })
        }
        return
      }

      // Body drag with snap
      const rawX = origOverlay.x + (x - startX)
      const rawY = origOverlay.y + (y - startY)
      const { x: newX, y: newY, guides } = computeSnap(id, rawX, rawY, canvas!)
      if (guidesRef) guidesRef.current = guides
      store().updateOverlay(id, { x: newX, y: newY })
    }

    function onMouseUp() {
      const hadGuides = (guidesRef?.current?.length ?? 0) > 0
      if (guidesRef) guidesRef.current = []
      dragging.current = null
      if (hadGuides) onRedraw?.()
    }

    function onKeyDown(e: KeyboardEvent) {
      const selectedId = getSelected()
      if (!selectedId) return
      const STEP = 1
      const delta: Record<string, { x?: number; y?: number }> = {
        ArrowUp: { y: -STEP },
        ArrowDown: { y: STEP },
        ArrowLeft: { x: -STEP },
        ArrowRight: { x: STEP },
      }
      const d = delta[e.key]
      if (!d) return
      e.preventDefault()
      const overlay = getOverlays().find((o) => o.id === selectedId)
      if (!overlay) return
      store().updateOverlay(selectedId, {
        x: overlay.x + (d.x ?? 0),
        y: overlay.y + (d.y ?? 0),
      })
    }

    canvas.addEventListener('dblclick', onDblClick)
    canvas.addEventListener('mousedown', onMouseDown)
    canvas.addEventListener('keydown', onKeyDown)
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)

    return () => {
      canvas.removeEventListener('dblclick', onDblClick)
      canvas.removeEventListener('mousedown', onMouseDown)
      canvas.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
    }
  })
}
