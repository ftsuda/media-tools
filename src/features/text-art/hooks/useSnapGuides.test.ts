import { renderHook } from '@testing-library/react'
import { useSnapGuides } from './useSnapGuides'
import type { Overlay } from '../../../types'

// T066 — useSnapGuides: guias geradas por posição do overlay

const CANVAS_SIZE = { width: 800, height: 600 }

function makeOverlay(x: number, y: number, id = 'ov1'): Overlay {
  return {
    id,
    type: 'text',
    content: 'T',
    x,
    y,
    rotation: 0,
    opacity: 1,
    fontSize: 48,
    fontFamily: 'Arial',
    color: '#fff',
    bold: false,
    italic: false,
  }
}

describe('useSnapGuides', () => {
  it('retorna função getGuides', () => {
    const { result } = renderHook(() => useSnapGuides(CANVAS_SIZE))
    expect(typeof result.current.getGuides).toBe('function')
  })

  it('gera guia horizontal quando overlay está próximo ao centro vertical do canvas', () => {
    const { result } = renderHook(() => useSnapGuides(CANVAS_SIZE))
    const overlay = makeOverlay(400, 300) // centro: 300 === canvas.height/2
    const guides = result.current.getGuides(overlay, [overlay])
    const hGuides = guides.filter((g) => g.orientation === 'horizontal')
    expect(hGuides.length).toBeGreaterThan(0)
  })

  it('gera guia vertical quando overlay está no centro horizontal do canvas', () => {
    const { result } = renderHook(() => useSnapGuides(CANVAS_SIZE))
    const overlay = makeOverlay(400, 300) // centro: 400 === canvas.width/2
    const guides = result.current.getGuides(overlay, [overlay])
    const vGuides = guides.filter((g) => g.orientation === 'vertical')
    expect(vGuides.length).toBeGreaterThan(0)
  })

  it('não gera guia quando overlay está longe do centro', () => {
    const { result } = renderHook(() => useSnapGuides(CANVAS_SIZE))
    const overlay = makeOverlay(100, 100)
    const guides = result.current.getGuides(overlay, [overlay])
    // Não deve ter guias de centro
    const centerGuides = guides.filter((g) => g.source === 'canvas-center')
    expect(centerGuides).toHaveLength(0)
  })

  it('gera guia de alinhamento entre dois overlays próximos', () => {
    const { result } = renderHook(() => useSnapGuides(CANVAS_SIZE))
    const ov1 = makeOverlay(200, 100, 'ov1')
    const ov2 = makeOverlay(400, 102, 'ov2') // y ≈ mesmo que ov1
    const guides = result.current.getGuides(ov2, [ov1, ov2])
    const alignGuides = guides.filter((g) => g.source === 'overlay-align')
    expect(alignGuides.length).toBeGreaterThan(0)
  })
})
