import { useState, useCallback } from 'react'

export const ZOOM_MIN = 0.25
export const ZOOM_MAX = 4
export const ZOOM_STEP = 0.25

/**
 * Estado de zoom compartilhado pelas três ferramentas.
 * Centraliza limites e passo — antes duplicados em cada página.
 */
export function useZoom() {
  const [zoom, setZoom] = useState(1)

  const zoomIn = useCallback(() => setZoom((z) => Math.min(z + ZOOM_STEP, ZOOM_MAX)), [])
  const zoomOut = useCallback(() => setZoom((z) => Math.max(z - ZOOM_STEP, ZOOM_MIN)), [])
  const resetZoom = useCallback(() => setZoom(1), [])

  return { zoom, zoomIn, zoomOut, resetZoom, min: ZOOM_MIN, max: ZOOM_MAX }
}
