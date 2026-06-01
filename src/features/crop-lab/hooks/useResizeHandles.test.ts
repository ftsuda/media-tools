import { renderHook, act } from '@testing-library/react'
import { useResizeHandles, hitTestHandle, HANDLE_CURSORS } from './useResizeHandles'
import { useCropStore } from '../store/cropStore'
import { createRef } from 'react'

// T046 — useResizeHandles: 8 handles, hit-test por posição, cursores dinâmicos

const SEL = { x: 0.1, y: 0.1, width: 0.6, height: 0.6 }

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
  useCropStore.setState({ selection: { ...SEL }, outputSize: null, squareMode: false, outScale: 1 })
})

describe('hitTestHandle', () => {
  it('retorna 0 (top-left) quando clica no canto superior esquerdo da seleção', () => {
    // Seleção começa em x=0.1, y=0.1 no canvas 800×600
    // Handle top-left está em (80, 60) pixel
    const idx = hitTestHandle({ x: 80, y: 60 }, SEL, { width: 800, height: 600 })
    expect(idx).toBe(0) // top-left
  })

  it('retorna 4 (bottom-right) quando clica no canto inferior direito', () => {
    // Seleção termina em x=0.7, y=0.7 → (560, 420)
    const idx = hitTestHandle({ x: 560, y: 420 }, SEL, { width: 800, height: 600 })
    expect(idx).toBe(4) // bottom-right
  })

  it('retorna 2 (top-right) quando clica no canto superior direito', () => {
    const idx = hitTestHandle({ x: 560, y: 60 }, SEL, { width: 800, height: 600 })
    expect(idx).toBe(2) // top-right
  })

  it('retorna 6 (bottom-left) quando clica no canto inferior esquerdo', () => {
    const idx = hitTestHandle({ x: 80, y: 420 }, SEL, { width: 800, height: 600 })
    expect(idx).toBe(6) // bottom-left
  })

  it('retorna 1 (top-center) quando clica no meio superior', () => {
    // top-center = x=0.4, y=0.1 → (320, 60)
    const idx = hitTestHandle({ x: 320, y: 60 }, SEL, { width: 800, height: 600 })
    expect(idx).toBe(1)
  })

  it('retorna -1 quando clica fora de qualquer handle', () => {
    const idx = hitTestHandle({ x: 400, y: 300 }, SEL, { width: 800, height: 600 })
    expect(idx).toBe(-1)
  })
})

describe('HANDLE_CURSORS', () => {
  it('tem 8 entradas de cursor', () => {
    expect(HANDLE_CURSORS).toHaveLength(8)
  })

  it('handle 0 (top-left) tem cursor nw-resize', () => {
    expect(HANDLE_CURSORS[0]).toBe('nw-resize')
  })

  it('handle 4 (bottom-right) tem cursor se-resize', () => {
    expect(HANDLE_CURSORS[4]).toBe('se-resize')
  })
})

describe('useResizeHandles', () => {
  it('não quebra quando canvasRef.current é null', () => {
    const ref = createRef<HTMLCanvasElement>()
    expect(() => {
      renderHook(() => useResizeHandles(ref, 1))
    }).not.toThrow()
  })

  it('atualiza seleção ao arrastar handle bottom-right', async () => {
    const ref = makeCanvasRef(800, 600)
    renderHook(() => useResizeHandles(ref, 1))

    // Seleção: x=0.1, y=0.1, w=0.6, h=0.6
    // Handle bottom-right em (560, 420)
    await act(async () => {
      ref.current.dispatchEvent(
        new MouseEvent('mousedown', { clientX: 560, clientY: 420, bubbles: true }),
      )
      window.dispatchEvent(
        new MouseEvent('mousemove', { clientX: 640, clientY: 480, bubbles: true }),
      )
      window.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
    })

    const sel = useCropStore.getState().selection
    expect(sel).not.toBeNull()
    // novo bottom-right em 640/800=0.8, 480/600=0.8
    // width = 0.8 - 0.1 = 0.7
    expect(sel!.width).toBeCloseTo(0.7, 3)
    expect(sel!.height).toBeCloseTo(0.7, 3)
  })
})
