import type { RefObject } from 'react'

interface CropCanvasProps {
  canvasRef: RefObject<HTMLCanvasElement | null>
  width: number
  height: number
  zoom?: number
}

export function CropCanvas({ canvasRef, width, height, zoom = 1 }: CropCanvasProps) {
  const cssW = Math.round(width * zoom)
  const cssH = Math.round(height * zoom)
  return (
    <div className="position-relative d-inline-block" style={{ width: cssW, height: cssH }}>
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        className="d-block"
        style={{ cursor: 'crosshair', width: cssW, height: cssH }}
      />
    </div>
  )
}
