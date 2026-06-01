import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'
import { useCropStore } from '../store/cropStore'

export function useCropSelection(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  displayWidth: number,
) {
  const setSelection = useCropStore((s) => s.setSelection)
  const isDragging = useRef(false)
  const startPos = useRef({ x: 0, y: 0 })
  const hasMoved = useRef(false)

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
      isDragging.current = true
      hasMoved.current = false
      const { nx, ny } = toNorm(e.clientX, e.clientY)
      startPos.current = { x: nx, y: ny }
    }

    function onMouseMove(e: MouseEvent) {
      if (!isDragging.current) return
      hasMoved.current = true
      const { nx, ny } = toNorm(e.clientX, e.clientY)
      const x = Math.max(0, Math.min(startPos.current.x, nx))
      const y = Math.max(0, Math.min(startPos.current.y, ny))
      const w = Math.abs(nx - startPos.current.x)
      const h = Math.abs(ny - startPos.current.y)
      setSelection({ x, y, width: Math.min(w, 1 - x), height: Math.min(h, 1 - y) })
    }

    function onMouseUp() {
      if (!isDragging.current) return
      isDragging.current = false
      if (!hasMoved.current) {
        setSelection(null)
      }
    }

    canvas.addEventListener('mousedown', onMouseDown)
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)

    return () => {
      canvas.removeEventListener('mousedown', onMouseDown)
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
    }
  }, [canvasRef, setSelection, displayWidth])
}
