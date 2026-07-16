import { renderHook, act } from '@testing-library/react'
import { useCropNudge } from './useCropNudge'
import { useCropStore } from '../store/cropStore'

// Nudge — setas movem a seleção de crop em passos de 1px (10px com Shift)

function pressArrow(key: string, init: KeyboardEventInit = {}) {
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true, bubbles: true, ...init }))
  })
}

beforeEach(() => {
  useCropStore.setState({ selection: { x: 0.5, y: 0.5, width: 0.2, height: 0.2 } })
})

describe('useCropNudge', () => {
  it('ArrowRight move a seleção 1px de display para a direita', () => {
    renderHook(() => useCropNudge(100, 100))
    pressArrow('ArrowRight')
    expect(useCropStore.getState().selection?.x).toBeCloseTo(0.51, 9)
  })

  it('Shift+seta move 10px', () => {
    renderHook(() => useCropNudge(100, 100))
    pressArrow('ArrowDown', { shiftKey: true })
    expect(useCropStore.getState().selection?.y).toBeCloseTo(0.6, 9)
  })

  it('não deixa a seleção sair da imagem', () => {
    useCropStore.setState({ selection: { x: 0.79, y: 0.5, width: 0.2, height: 0.2 } })
    renderHook(() => useCropNudge(100, 100))
    pressArrow('ArrowRight', { shiftKey: true })
    expect(useCropStore.getState().selection?.x).toBeCloseTo(0.8, 9)
  })

  it('não faz nada sem seleção', () => {
    useCropStore.setState({ selection: null })
    renderHook(() => useCropNudge(100, 100))
    pressArrow('ArrowRight')
    expect(useCropStore.getState().selection).toBeNull()
  })

  it('ignora setas em campos de formulário e com Ctrl', () => {
    renderHook(() => useCropNudge(100, 100))

    const input = document.createElement('input')
    document.body.appendChild(input)
    act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true, bubbles: true }))
    })
    input.remove()
    pressArrow('ArrowRight', { ctrlKey: true })

    expect(useCropStore.getState().selection?.x).toBeCloseTo(0.5, 9)
  })
})
