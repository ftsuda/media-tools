import { renderHook, act } from '@testing-library/react'
import { useCanvasInteraction } from './useCanvasInteraction'
import { useTextArtStore } from '../store/textArtStore'
import { createRef } from 'react'
import type { TextOverlay } from '../../../types'

// T064 — useCanvasInteraction: arrastar overlay, duplo-clique cria texto, setas ajuste fino

const TEXT_OVERLAY: TextOverlay = {
  id: 'ov1',
  type: 'text',
  content: 'Texto',
  x: 200,
  y: 150,
  rotation: 0,
  opacity: 1,
  fontSize: 48,
  fontFamily: 'Arial',
  color: '#ffffff',
  bold: false,
  italic: false,
}

function makeCanvasRef(w = 800, h = 600) {
  const ref = createRef<HTMLCanvasElement>() as { current: HTMLCanvasElement }
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  Object.defineProperty(canvas, 'getBoundingClientRect', {
    value: () => ({ left: 0, top: 0, width: w, height: h }),
  })
  ref.current = canvas
  return ref
}

beforeEach(() => {
  useTextArtStore.setState({ overlays: [], selectedOverlayId: null, segments: [], recordingState: 'idle' })
})

describe('useCanvasInteraction', () => {
  it('não quebra quando canvasRef.current é null', () => {
    const ref = createRef<HTMLCanvasElement>()
    expect(() => renderHook(() => useCanvasInteraction(ref))).not.toThrow()
  })

  it('duplo-clique em área vazia cria overlay de texto no ponto clicado', async () => {
    const ref = makeCanvasRef()
    renderHook(() => useCanvasInteraction(ref))

    await act(async () => {
      ref.current.dispatchEvent(
        new MouseEvent('dblclick', { clientX: 300, clientY: 200, bubbles: true }),
      )
    })

    const overlays = useTextArtStore.getState().overlays
    expect(overlays).toHaveLength(1)
    expect(overlays[0].type).toBe('text')
    expect(overlays[0].x).toBe(300)
    expect(overlays[0].y).toBe(200)
  })

  it('arrastar overlay atualiza sua posição', async () => {
    useTextArtStore.setState({ overlays: [{ ...TEXT_OVERLAY }], selectedOverlayId: 'ov1' })
    const ref = makeCanvasRef()
    renderHook(() => useCanvasInteraction(ref))

    await act(async () => {
      // mousedown sobre o overlay (em 200, 150)
      ref.current.dispatchEvent(
        new MouseEvent('mousedown', { clientX: 200, clientY: 150, bubbles: true }),
      )
      window.dispatchEvent(
        new MouseEvent('mousemove', { clientX: 250, clientY: 180, bubbles: true }),
      )
      window.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
    })

    const overlay = useTextArtStore.getState().overlays[0]
    // delta: +50, +30
    expect(overlay.x).toBeCloseTo(250, 0)
    expect(overlay.y).toBeCloseTo(180, 0)
  })

  it('seta para cima move overlay selecionado 1px no eixo Y', async () => {
    useTextArtStore.setState({ overlays: [{ ...TEXT_OVERLAY }], selectedOverlayId: 'ov1' })
    const ref = makeCanvasRef()
    renderHook(() => useCanvasInteraction(ref))

    await act(async () => {
      ref.current.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }),
      )
    })

    const overlay = useTextArtStore.getState().overlays[0]
    expect(overlay.y).toBe(149)
  })
})
