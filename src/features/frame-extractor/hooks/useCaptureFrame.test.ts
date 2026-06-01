import { createRef } from 'react'
import { useCaptureFrame } from './useCaptureFrame'

// T033 — useCaptureFrame: draw current video frame onto off-screen canvas

const mockDrawImage = vi.fn()
const mockGetContext = vi.fn(() => ({ drawImage: mockDrawImage }))
const mockToDataURL = vi.fn(() => 'data:image/jpeg;base64,abc')

function mockCanvas() {
  return {
    width: 0,
    height: 0,
    getContext: mockGetContext,
    toDataURL: mockToDataURL,
  } as unknown as HTMLCanvasElement
}

beforeEach(() => {
  const originalCreateElement = document.createElement.bind(document)
  vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
    if (tag === 'canvas') return mockCanvas()
    return originalCreateElement(tag as keyof HTMLElementTagNameMap)
  })
  mockDrawImage.mockClear()
  mockToDataURL.mockClear()
  mockGetContext.mockClear()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('useCaptureFrame', () => {
  it('retorna null quando videoRef está vazio', () => {
    const ref = createRef<HTMLVideoElement>()
    const { captureFrame } = useCaptureFrame(ref)
    expect(captureFrame(640, 480)).toBeNull()
  })

  it('chama drawImage com o elemento de vídeo', () => {
    const ref = createRef<HTMLVideoElement | null>() as { current: HTMLVideoElement }
    ref.current = document.createElement('video') as unknown as HTMLVideoElement
    const { captureFrame } = useCaptureFrame(ref)

    captureFrame(640, 480)

    expect(mockDrawImage).toHaveBeenCalledWith(ref.current, 0, 0, 640, 480)
  })

  it('chama toDataURL com image/jpeg e qualidade 0.92', () => {
    const ref = createRef<HTMLVideoElement | null>() as { current: HTMLVideoElement }
    ref.current = document.createElement('video') as unknown as HTMLVideoElement
    const { captureFrame } = useCaptureFrame(ref)

    captureFrame(320, 240)

    expect(mockToDataURL).toHaveBeenCalledWith('image/jpeg', 0.92)
  })

  it('retorna a dataUrl produzida pelo canvas', () => {
    const ref = createRef<HTMLVideoElement | null>() as { current: HTMLVideoElement }
    ref.current = document.createElement('video') as unknown as HTMLVideoElement
    const { captureFrame } = useCaptureFrame(ref)

    const result = captureFrame(320, 240)

    expect(result).toBe('data:image/jpeg;base64,abc')
  })
})
