import '@testing-library/jest-dom'

// jsdom não implementa URL.createObjectURL/revokeObjectURL
Object.assign(URL, {
  createObjectURL: vi.fn(() => 'blob:http://localhost/mock'),
  revokeObjectURL: vi.fn(),
})

// jsdom não implementa ResizeObserver (usado pelo TextArtPage para medir o canvas)
class ResizeObserverStub {
  observe = vi.fn()
  unobserve = vi.fn()
  disconnect = vi.fn()
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver

// jsdom não implementa reprodução de mídia
HTMLVideoElement.prototype.play = vi.fn().mockResolvedValue(undefined)
HTMLVideoElement.prototype.pause = vi.fn()

// requestVideoFrameCallback não faz parte do jsdom (API experimental)
Object.assign(HTMLVideoElement.prototype, {
  requestVideoFrameCallback: vi.fn().mockReturnValue(1),
  cancelVideoFrameCallback: vi.fn(),
})

// jsdom ignora currentTime quando nenhuma mídia está carregada.
// WeakMap garante que cada elemento tenha seu próprio valor.
const _currentTimeMap = new WeakMap<HTMLVideoElement, number>()
Object.defineProperty(HTMLVideoElement.prototype, 'currentTime', {
  get(this: HTMLVideoElement) {
    return _currentTimeMap.get(this) ?? 0
  },
  set(this: HTMLVideoElement, v: number) {
    _currentTimeMap.set(this, v)
  },
  configurable: true,
})
