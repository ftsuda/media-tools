import { renderHook, act } from '@testing-library/react'
import { useTouchCrop } from './useTouchCrop'
import { useCropStore } from '../store/cropStore'
import { createRef } from 'react'

// T049 — useTouchCrop: touch equivalente ao mouse (seleção e handles)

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

function makeTouch(clientX: number, clientY: number): Touch {
  return { clientX, clientY, identifier: 0 } as Touch
}

beforeEach(() => {
  useCropStore.setState({ selection: null, outputSize: null, squareMode: false, outScale: 1 })
})

describe('useTouchCrop', () => {
  it('não quebra quando canvasRef.current é null', () => {
    const ref = createRef<HTMLCanvasElement>()
    expect(() => renderHook(() => useTouchCrop(ref, 1))).not.toThrow()
  })

  it('cria seleção via touchstart + touchmove + touchend', async () => {
    const ref = makeCanvasRef(800, 600)
    renderHook(() => useTouchCrop(ref, 1))

    await act(async () => {
      ref.current.dispatchEvent(
        new TouchEvent('touchstart', {
          touches: [makeTouch(100, 100)],
          changedTouches: [makeTouch(100, 100)],
          bubbles: true,
        }),
      )
      ref.current.dispatchEvent(
        new TouchEvent('touchmove', {
          touches: [makeTouch(300, 250)],
          changedTouches: [makeTouch(300, 250)],
          bubbles: true,
        }),
      )
      ref.current.dispatchEvent(
        new TouchEvent('touchend', {
          touches: [],
          changedTouches: [makeTouch(300, 250)],
          bubbles: true,
        }),
      )
    })

    const sel = useCropStore.getState().selection
    expect(sel).not.toBeNull()
    expect(sel!.x).toBeCloseTo(100 / 800, 5)
    expect(sel!.y).toBeCloseTo(100 / 600, 5)
    expect(sel!.width).toBeCloseTo(200 / 800, 5)
    expect(sel!.height).toBeCloseTo(150 / 600, 5)
  })

  it('converte coordenada touch para valor normalizado correto', async () => {
    const ref = makeCanvasRef(400, 400)
    renderHook(() => useTouchCrop(ref, 0.5))

    await act(async () => {
      ref.current.dispatchEvent(
        new TouchEvent('touchstart', {
          touches: [makeTouch(0, 0)],
          changedTouches: [makeTouch(0, 0)],
          bubbles: true,
        }),
      )
      ref.current.dispatchEvent(
        new TouchEvent('touchmove', {
          touches: [makeTouch(200, 200)],
          changedTouches: [makeTouch(200, 200)],
          bubbles: true,
        }),
      )
      ref.current.dispatchEvent(
        new TouchEvent('touchend', {
          touches: [],
          changedTouches: [makeTouch(200, 200)],
          bubbles: true,
        }),
      )
    })

    const sel = useCropStore.getState().selection
    expect(sel).not.toBeNull()
    expect(sel!.width).toBeCloseTo(0.5, 5)
    expect(sel!.height).toBeCloseTo(0.5, 5)
  })
})
