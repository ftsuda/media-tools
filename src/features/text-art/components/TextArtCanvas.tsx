import type { RefObject } from 'react'

interface TextArtCanvasProps {
  canvasRef: RefObject<HTMLCanvasElement | null>
}

export function TextArtCanvas({ canvasRef }: TextArtCanvasProps) {
  return (
    <div className="position-relative d-inline-block">
      <canvas
        ref={canvasRef}
        className="d-block border rounded"
        style={{ maxWidth: '100%' }}
      />
    </div>
  )
}
