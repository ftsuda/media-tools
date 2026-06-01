import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'
import { useCropStore } from '../store/cropStore'

export function useTouchCrop(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  displayWidth: number,
) {
  const setSelection = useCropStore((s) => s.setSelection)
  const startPos = useRef({ x: 0, y: 0 })
  const isTouching = useRef(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    function toNorm(clientX: number, clientY: number) {
      const rect = canvas!.getBoundingClientRect()
      return {
        nx: Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)),
        ny: Math.max(0, Math.min(1, (clientY - rect.top) / rect.height)),
      }
    }

    function onTouchStart(e: TouchEvent) {
      e.preventDefault()
      const t = e.touches[0]
      if (!t) return
      isTouching.current = true
      const { nx, ny } = toNorm(t.clientX, t.clientY)
      startPos.current = { x: nx, y: ny }
    }

    function onTouchMove(e: TouchEvent) {
      if (!isTouching.current) return
      e.preventDefault()
      const t = e.touches[0]
      if (!t) return
      const { nx, ny } = toNorm(t.clientX, t.clientY)
      const x = Math.min(startPos.current.x, nx)
      const y = Math.min(startPos.current.y, ny)
      const w = Math.abs(nx - startPos.current.x)
      const h = Math.abs(ny - startPos.current.y)
      setSelection({ x, y, width: w, height: h })
    }

    function onTouchEnd() {
      isTouching.current = false
    }

    canvas.addEventListener('touchstart', onTouchStart, { passive: false })
    canvas.addEventListener('touchmove', onTouchMove, { passive: false })
    canvas.addEventListener('touchend', onTouchEnd)

    return () => {
      canvas.removeEventListener('touchstart', onTouchStart)
      canvas.removeEventListener('touchmove', onTouchMove)
      canvas.removeEventListener('touchend', onTouchEnd)
    }
  }, [canvasRef, setSelection, displayWidth])
}
