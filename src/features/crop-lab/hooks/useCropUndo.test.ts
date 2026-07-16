import { renderHook, act } from '@testing-library/react'
import { useCropUndo } from './useCropUndo'
import { useCropStore } from '../store/cropStore'
import type { CropSelection } from '../../../types'

// Undo — Ctrl+Z desfaz mudanças na seleção; rajadas viram uma entrada só

function sel(x: number): CropSelection {
  return { x, y: 0.1, width: 0.2, height: 0.2 }
}

function pressUndo() {
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, cancelable: true, bubbles: true }))
  })
}

beforeEach(() => {
  vi.useFakeTimers()
  useCropStore.setState({ selection: null })
})

afterEach(() => {
  vi.useRealTimers()
})

describe('useCropUndo', () => {
  it('Ctrl+Z desfaz a última mudança', () => {
    renderHook(() => useCropUndo())

    act(() => {
      useCropStore.getState().setSelection(sel(0.1))
      vi.advanceTimersByTime(600)
    })
    act(() => {
      useCropStore.getState().setSelection(sel(0.4))
      vi.advanceTimersByTime(600)
    })

    pressUndo()
    expect(useCropStore.getState().selection?.x).toBeCloseTo(0.1, 9)

    pressUndo()
    expect(useCropStore.getState().selection).toBeNull()
  })

  it('rajada de mudanças (arrasto) vira uma única entrada de histórico', () => {
    renderHook(() => useCropUndo())

    act(() => {
      useCropStore.getState().setSelection(sel(0.1))
      vi.advanceTimersByTime(600)
    })

    // Simula arrasto: várias mudanças sem pausa
    act(() => {
      for (let i = 1; i <= 10; i++) {
        useCropStore.getState().setSelection(sel(0.1 + i * 0.05))
        vi.advanceTimersByTime(50)
      }
      vi.advanceTimersByTime(600)
    })

    pressUndo()
    expect(useCropStore.getState().selection?.x).toBeCloseTo(0.1, 9)
  })

  it('sem histórico, Ctrl+Z não altera nada', () => {
    useCropStore.setState({ selection: sel(0.3) })
    renderHook(() => useCropUndo())

    pressUndo()
    expect(useCropStore.getState().selection?.x).toBeCloseTo(0.3, 9)
  })

  it('desfazer não gera nova entrada de histórico', () => {
    renderHook(() => useCropUndo())

    act(() => {
      useCropStore.getState().setSelection(sel(0.1))
      vi.advanceTimersByTime(600)
    })
    act(() => {
      useCropStore.getState().setSelection(sel(0.4))
      vi.advanceTimersByTime(600)
    })

    pressUndo()
    pressUndo()
    pressUndo()
    // Pilha esgotada: permanece no estado mais antigo (null), sem reintroduzir estados
    expect(useCropStore.getState().selection).toBeNull()
  })
})
