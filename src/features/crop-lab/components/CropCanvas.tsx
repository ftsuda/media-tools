import type { RefObject } from 'react'

interface CropCanvasProps {
  canvasRef: RefObject<HTMLCanvasElement | null>
  width: number
  height: number
}

export function CropCanvas({ canvasRef, width, height }: CropCanvasProps) {
  return (
    <div className="position-relative d-inline-block" style={{ width, height }}>
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        className="d-block"
        style={{ cursor: 'crosshair' }}
      />
    </div>
  )
}
