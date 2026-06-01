import { renderHook, act } from '@testing-library/react'
import { useCropSelection } from './useCropSelection'
import { useCropStore } from '../store/cropStore'
import { createRef } from 'react'

// T045 — useCropSelection: criar seleção arrastando (mousedown → mousemove → mouseup)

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

function mousedown(canvas: HTMLCanvasElement, x: number, y: number) {
  canvas.dispatchEvent(new MouseEvent('mousedown', { clientX: x, clientY: y, bubbles: true }))
}

function mousemove(x: number, y: number) {
  window.dispatchEvent(new MouseEvent('mousemove', { clientX: x, clientY: y, bubbles: true }))
}

function mouseup() {
  window.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
}

beforeEach(() => {
  useCropStore.setState({ selection: null, outputSize: null, squareMode: false, outScale: 1 })
})

describe('useCropSelection', () => {
  it('não cria seleção sem arrastar', () => {
    const ref = makeCanvasRef()
    renderHook(() => useCropSelection(ref, 1))
    expect(useCropStore.getState().selection).toBeNull()
  })

  it('cria seleção normalizada após drag completo', async () => {
    const ref = makeCanvasRef(800, 600)
    renderHook(() => useCropSelection(ref, 1))

    await act(async () => {
      mousedown(ref.current, 100, 100)
      mousemove(300, 250)
      mouseup()
    })

    const sel = useCropStore.getState().selection
    expect(sel).not.toBeNull()
    expect(sel!.x).toBeCloseTo(100 / 800, 5)
    expect(sel!.y).toBeCloseTo(100 / 600, 5)
    expect(sel!.width).toBeCloseTo(200 / 800, 5)
    expect(sel!.height).toBeCloseTo(150 / 600, 5)
  })

  it('normaliza seleção quando arrasta em direção negativa', async () => {
    const ref = makeCanvasRef(800, 600)
    renderHook(() => useCropSelection(ref, 1))

    await act(async () => {
      mousedown(ref.current, 400, 300)
      mousemove(200, 150)
      mouseup()
    })

    const sel = useCropStore.getState().selection
    expect(sel).not.toBeNull()
    // x deve ser o menor dos dois pontos
    expect(sel!.x).toBeCloseTo(200 / 800, 5)
    expect(sel!.y).toBeCloseTo(150 / 600, 5)
    expect(sel!.width).toBeCloseTo(200 / 800, 5)
    expect(sel!.height).toBeCloseTo(150 / 600, 5)
  })

  it('considera dispRatio na normalização', async () => {
    // canvas display 400×300, dispRatio 0.5 → natural 800×600
    const ref = makeCanvasRef(400, 300)
    renderHook(() => useCropSelection(ref, 0.5))

    await act(async () => {
      mousedown(ref.current, 50, 50)
      mousemove(150, 100)
      mouseup()
    })

    const sel = useCropStore.getState().selection
    expect(sel).not.toBeNull()
    // Coordenadas normalizadas em relação ao canvas de display
    expect(sel!.x).toBeCloseTo(50 / 400, 5)
    expect(sel!.width).toBeCloseTo(100 / 400, 5)
  })

  it('não finaliza seleção se mousemove não foi chamado', async () => {
    const ref = makeCanvasRef()
    renderHook(() => useCropSelection(ref, 1))

    await act(async () => {
      mousedown(ref.current, 100, 100)
      mouseup()
    })

    // Apenas um clique sem mover — seleção mínima ou nula
    const sel = useCropStore.getState().selection
    // Aceita null ou seleção com dimensão 0
    if (sel !== null) {
      expect(sel.width).toBeCloseTo(0, 3)
      expect(sel.height).toBeCloseTo(0, 3)
    }
  })
})
