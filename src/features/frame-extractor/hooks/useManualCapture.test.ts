import { createRef, act } from 'react'
import { renderHook } from '@testing-library/react'
import { useManualCapture } from './useManualCapture'
import { useFrameExtractorStore } from '../store/frameExtractorStore'

// T034 — useManualCapture: captura frame atual e insere ordenado por tempo

vi.mock('./useCaptureFrame', () => ({
  useCaptureFrame: () => ({
    captureFrame: vi.fn(() => 'data:image/jpeg;base64,frame'),
  }),
}))

beforeEach(() => {
  useFrameExtractorStore.setState({ frames: [], selectedFrameId: null })
})

function makeVideoElement(currentTime: number) {
  const video = document.createElement('video')
  Object.defineProperty(video, 'currentTime', { value: currentTime, writable: true, configurable: true })
  Object.defineProperty(video, 'videoWidth', { value: 640, configurable: true })
  Object.defineProperty(video, 'videoHeight', { value: 480, configurable: true })
  return video
}

describe('useManualCapture', () => {
  it('não captura quando videoRef está vazio', () => {
    const ref = createRef<HTMLVideoElement>()
    const { result } = renderHook(() => useManualCapture(ref))
    act(() => result.current.captureManual())
    expect(useFrameExtractorStore.getState().frames).toHaveLength(0)
  })

  it('adiciona frame manual com source=manual', () => {
    const ref = createRef<HTMLVideoElement | null>() as { current: HTMLVideoElement }
    ref.current = makeVideoElement(5)

    const { result } = renderHook(() => useManualCapture(ref))
    act(() => result.current.captureManual())

    const frames = useFrameExtractorStore.getState().frames
    expect(frames).toHaveLength(1)
    expect(frames[0].source).toBe('manual')
    expect(frames[0].time).toBe(5)
    expect(frames[0].dataUrl).toBe('data:image/jpeg;base64,frame')
  })

  it('insere frames em ordem crescente de tempo', () => {
    const ref = createRef<HTMLVideoElement | null>() as { current: HTMLVideoElement }
    ref.current = makeVideoElement(10)

    const { result } = renderHook(() => useManualCapture(ref))

    act(() => result.current.captureManual())
    ref.current = makeVideoElement(3)
    act(() => result.current.captureManual())

    const frames = useFrameExtractorStore.getState().frames
    expect(frames[0].time).toBe(3)
    expect(frames[1].time).toBe(10)
  })
})
