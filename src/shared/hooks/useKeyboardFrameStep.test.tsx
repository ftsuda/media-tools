import { renderHook } from '@testing-library/react'
import { act } from '@testing-library/react'
import { useKeyboardFrameStep } from './useKeyboardFrameStep'

// Setas ← → percorrem frames com o vídeo pausado

function makeVideoRef(paused = true) {
  const video = document.createElement('video')
  Object.defineProperty(video, 'paused', { value: paused, configurable: true })
  return { current: video }
}

function pressKey(key: string, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent('keydown', { key, cancelable: true, bubbles: true, ...init })
  act(() => {
    window.dispatchEvent(event)
  })
  return event
}

describe('useKeyboardFrameStep', () => {
  it('ArrowRight avança um frame com vídeo pausado', () => {
    const stepForward = vi.fn()
    const stepBackward = vi.fn()
    renderHook(() => useKeyboardFrameStep(makeVideoRef(), stepForward, stepBackward))

    const event = pressKey('ArrowRight')

    expect(stepForward).toHaveBeenCalledTimes(1)
    expect(stepBackward).not.toHaveBeenCalled()
    expect(event.defaultPrevented).toBe(true)
  })

  it('ArrowLeft retrocede um frame com vídeo pausado', () => {
    const stepForward = vi.fn()
    const stepBackward = vi.fn()
    renderHook(() => useKeyboardFrameStep(makeVideoRef(), stepForward, stepBackward))

    pressKey('ArrowLeft')

    expect(stepBackward).toHaveBeenCalledTimes(1)
    expect(stepForward).not.toHaveBeenCalled()
  })

  it('não faz nada com o vídeo em reprodução', () => {
    const stepForward = vi.fn()
    renderHook(() => useKeyboardFrameStep(makeVideoRef(false), stepForward, vi.fn()))

    const event = pressKey('ArrowRight')

    expect(stepForward).not.toHaveBeenCalled()
    expect(event.defaultPrevented).toBe(false)
  })

  it('ignora eventos já tratados (defaultPrevented)', () => {
    const stepForward = vi.fn()
    renderHook(() => useKeyboardFrameStep(makeVideoRef(), stepForward, vi.fn()))

    const event = new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true, bubbles: true })
    event.preventDefault()
    act(() => {
      window.dispatchEvent(event)
    })

    expect(stepForward).not.toHaveBeenCalled()
  })

  it('ignora setas digitadas dentro de campos de formulário', () => {
    const stepForward = vi.fn()
    renderHook(() => useKeyboardFrameStep(makeVideoRef(), stepForward, vi.fn()))

    const input = document.createElement('input')
    document.body.appendChild(input)
    act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true, bubbles: true }))
    })
    input.remove()

    expect(stepForward).not.toHaveBeenCalled()
  })

  it('ignora setas com modificadores pressionados', () => {
    const stepForward = vi.fn()
    renderHook(() => useKeyboardFrameStep(makeVideoRef(), stepForward, vi.fn()))

    pressKey('ArrowRight', { ctrlKey: true })
    pressKey('ArrowRight', { shiftKey: true })

    expect(stepForward).not.toHaveBeenCalled()
  })

  it('ignora outras teclas', () => {
    const stepForward = vi.fn()
    const stepBackward = vi.fn()
    renderHook(() => useKeyboardFrameStep(makeVideoRef(), stepForward, stepBackward))

    pressKey('ArrowUp')
    pressKey(' ')
    pressKey('Enter')

    expect(stepForward).not.toHaveBeenCalled()
    expect(stepBackward).not.toHaveBeenCalled()
  })

  it('remove o listener ao desmontar', () => {
    const stepForward = vi.fn()
    const { unmount } = renderHook(() => useKeyboardFrameStep(makeVideoRef(), stepForward, vi.fn()))

    unmount()
    pressKey('ArrowRight')

    expect(stepForward).not.toHaveBeenCalled()
  })
})
