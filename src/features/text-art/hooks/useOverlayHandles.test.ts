import { renderHook } from '@testing-library/react'
import { useOverlayHandles, normalizeAngle } from './useOverlayHandles'
import { useTextArtStore } from '../store/textArtStore'
import { createRef } from 'react'
import type { TextOverlay } from '../../../types'

// T065 — useOverlayHandles: handle de redimensionamento + rotação (snap 15° + Shift)

const TEXT_OVERLAY: TextOverlay = {
  id: 'ov1',
  type: 'text',
  content: 'Texto',
  x: 400,
  y: 300,
  rotation: 0,
  opacity: 1,
  fontSize: 48,
  fontFamily: 'Arial',
  color: '#ffffff',
  bold: false,
  italic: false,
}

describe('normalizeAngle', () => {
  it('mantém ângulos dentro de -180 a 180', () => {
    expect(normalizeAngle(0)).toBe(0)
    expect(normalizeAngle(90)).toBe(90)
    expect(normalizeAngle(-90)).toBe(-90)
  })

  it('normaliza 270° para -90°', () => {
    expect(normalizeAngle(270)).toBeCloseTo(-90, 5)
  })

  it('normaliza 360° para 0°', () => {
    expect(normalizeAngle(360)).toBeCloseTo(0, 5)
  })

  it('snap de 15° em múltiplos', () => {
    // 14° → snap para 15°
    expect(Math.round(normalizeAngle(14) / 15) * 15).toBe(15)
    expect(Math.round(normalizeAngle(29) / 15) * 15).toBe(30)
  })
})

describe('useOverlayHandles', () => {
  beforeEach(() => {
    useTextArtStore.setState({
      overlays: [{ ...TEXT_OVERLAY }],
      selectedOverlayId: 'ov1',
      segments: [],
      recordingState: 'idle',
    })
  })

  it('não quebra quando canvasRef.current é null', () => {
    const ref = createRef<HTMLCanvasElement>()
    expect(() => renderHook(() => useOverlayHandles(ref))).not.toThrow()
  })

  it('retorna getHandlePositions que calcula 2 handles para overlay selecionado', () => {
    const ref = createRef<HTMLCanvasElement>()
    const { result } = renderHook(() => useOverlayHandles(ref))
    const handles = result.current.getHandlePositions(TEXT_OVERLAY)
    // resize handle + rotation handle = 2
    expect(handles).toHaveLength(2)
  })

  it('handle de rotação está acima do overlay', () => {
    const ref = createRef<HTMLCanvasElement>()
    const { result } = renderHook(() => useOverlayHandles(ref))
    const handles = result.current.getHandlePositions(TEXT_OVERLAY)
    const rotHandle = handles.find((h) => h.type === 'rotate')
    expect(rotHandle).toBeDefined()
    // rotation handle deve estar acima (y menor) do overlay
    expect(rotHandle!.y).toBeLessThan(TEXT_OVERLAY.y)
  })
})
