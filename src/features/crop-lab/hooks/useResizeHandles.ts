import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'
import { useCropStore } from '../store/cropStore'
import type { CropSelection } from '../../../types'

const HANDLE_RADIUS = 8

// Handle order: 0=TL, 1=TC, 2=TR, 3=ML, 4=BR, 5=BC, 6=BL, 7=MR
// Positions as [xFrac, yFrac] within the selection bounding box
const HANDLE_POSITIONS = [
  [0, 0],   // 0 TL
  [0.5, 0], // 1 TC
  [1, 0],   // 2 TR
  [0, 0.5], // 3 ML
  [1, 1],   // 4 BR
  [0.5, 1], // 5 BC
  [0, 1],   // 6 BL
  [1, 0.5], // 7 MR
] as const

export const HANDLE_CURSORS = [
  'nw-resize', 'n-resize', 'ne-resize',
  'w-resize',  'se-resize',
  's-resize',  'sw-resize', 'e-resize',
] as const

interface Point { x: number; y: number }
interface Size { width: number; height: number }

export function hitTestHandle(
  pt: Point,
  sel: CropSelection,
  canvasSize: Size,
): number {
  const { x, y, width, height } = sel
  const { width: cw, height: ch } = canvasSize

  for (let i = 0; i < HANDLE_POSITIONS.length; i++) {
    const [hx, hy] = HANDLE_POSITIONS[i]
    const px = (x + width * hx) * cw
    const py = (y + height * hy) * ch
    const dx = pt.x - px
    const dy = pt.y - py
    if (dx * dx + dy * dy <= HANDLE_RADIUS * HANDLE_RADIUS * 4) return i
  }
  return -1
}

export function useResizeHandles(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  displayWidth: number,
) {
  const getSelection = () => useCropStore.getState().selection
  const setSelection = useCropStore.getState().setSelection
  const draggingHandle = useRef(-1)
  const startSel = useRef<CropSelection | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    function toNorm(clientX: number, clientY: number) {
      const rect = canvas!.getBoundingClientRect()
      return {
        nx: (clientX - rect.left) / rect.width,
        ny: (clientY - rect.top) / rect.height,
      }
    }

    function onMouseDown(e: MouseEvent) {
      const sel = getSelection()
      if (!sel) return
      const rect = canvas!.getBoundingClientRect()
      // Scale CSS coords to canvas-internal coords (accounts for CSS zoom)
      const scaleX = canvas!.width / rect.width
      const scaleY = canvas!.height / rect.height
      const pt = {
        x: (e.clientX - rect.left) * scaleX,
        y: (e.clientY - rect.top) * scaleY,
      }
      const idx = hitTestHandle(pt, sel, { width: canvas!.width, height: canvas!.height })
      if (idx === -1) return
      e.stopPropagation()
      draggingHandle.current = idx
      startSel.current = { ...sel }
    }

    function onMouseMove(e: MouseEvent) {
      if (draggingHandle.current === -1) return
      const sel = startSel.current
      if (!sel) return
      const { nx, ny } = toNorm(e.clientX, e.clientY)
      const idx = draggingHandle.current
      const [hx, hy] = HANDLE_POSITIONS[idx]

      let { x, y, width, height } = sel

      if (hx === 0) {
        // left edge moving
        const newX = Math.max(0, Math.min(nx, x + width))
        width = x + width - newX
        x = newX
      } else if (hx === 1) {
        // right edge moving
        width = Math.max(0, Math.min(1 - x, nx - x))
      }

      if (hy === 0) {
        // top edge moving
        const newY = Math.max(0, Math.min(ny, y + height))
        height = y + height - newY
        y = newY
      } else if (hy === 1) {
        // bottom edge moving
        height = Math.max(0, Math.min(1 - y, ny - y))
      }

      setSelection({ x, y, width, height })
    }

    function onMouseUp() {
      draggingHandle.current = -1
      startSel.current = null
    }

    canvas.addEventListener('mousedown', onMouseDown)
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)

    return () => {
      canvas.removeEventListener('mousedown', onMouseDown)
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
    }
  }, [canvasRef, displayWidth])
}
