import { createRef, act } from 'react'
import { renderHook } from '@testing-library/react'
import { useAutoExtraction } from './useAutoExtraction'
import { useFrameExtractorStore } from '../store/frameExtractorStore'

// T035 — useAutoExtraction: N frames entre startPct e endPct; seek → seeked → captura

vi.mock('./useCaptureFrame', () => ({
  useCaptureFrame: () => ({
    captureFrame: vi.fn(() => 'data:image/jpeg;base64,auto'),
  }),
}))

function makeVideoRef(duration = 100) {
  const ref = createRef<HTMLVideoElement | null>() as { current: HTMLVideoElement }
  const video = document.createElement('video') as unknown as HTMLVideoElement
  Object.defineProperty(video, 'duration', { value: duration, configurable: true })
  Object.defineProperty(video, 'videoWidth', { value: 640, configurable: true })
  Object.defineProperty(video, 'videoHeight', { value: 480, configurable: true })

  // Auto-fire 'seeked' when currentTime is set
  let _currentTime = 0
  Object.defineProperty(video, 'currentTime', {
    get: () => _currentTime,
    set: (v: number) => {
      _currentTime = v
      video.dispatchEvent(new Event('seeked'))
    },
    configurable: true,
  })

  ref.current = video
  return ref
}

beforeEach(() => {
  useFrameExtractorStore.setState({ frames: [], selectedFrameId: null, segments: [] })
})

describe('useAutoExtraction', () => {
  it('extrai o número correto de frames', async () => {
    const ref = makeVideoRef(100)
    const { result } = renderHook(() => useAutoExtraction(ref))

    await act(async () => {
      await result.current.extract({ count: 5, startPct: 0, endPct: 100 })
    })

    expect(useFrameExtractorStore.getState().frames).toHaveLength(5)
  })

  it('todos os frames têm source=auto', async () => {
    const ref = makeVideoRef(100)
    const { result } = renderHook(() => useAutoExtraction(ref))

    await act(async () => {
      await result.current.extract({ count: 3, startPct: 0, endPct: 100 })
    })

    const frames = useFrameExtractorStore.getState().frames
    expect(frames.every((f) => f.source === 'auto')).toBe(true)
  })

  it('distribui frames entre startPct e endPct', async () => {
    const ref = makeVideoRef(100)
    const { result } = renderHook(() => useAutoExtraction(ref))

    await act(async () => {
      await result.current.extract({ count: 3, startPct: 0, endPct: 100 })
    })

    const times = useFrameExtractorStore.getState().frames.map((f) => f.time)
    expect(times[0]).toBeCloseTo(0, 1)
    expect(times[1]).toBeCloseTo(50, 1)
    expect(times[2]).toBeCloseTo(100, 1)
  })

  it('reporta progresso incrementalmente', async () => {
    const ref = makeVideoRef(100)
    const { result } = renderHook(() => useAutoExtraction(ref))

    await act(async () => {
      await result.current.extract({ count: 3, startPct: 0, endPct: 100 })
    })

    // After extraction, progress equals count
    expect(result.current.progress).toBe(3)
  })

  // T165 — com trechos marcados, eles são a linha de tempo da extração
  it('com trechos marcados, os frames saem só de dentro deles', async () => {
    useFrameExtractorStore.setState({
      segments: [{ start: 10, end: 20 }, { start: 80, end: 90 }],
    })
    const ref = makeVideoRef(100)
    const { result } = renderHook(() => useAutoExtraction(ref))

    await act(async () => {
      await result.current.extract({ count: 5, startPct: 0, endPct: 100 })
    })

    const times = useFrameExtractorStore.getState().frames.map((f) => f.time)
    expect(times).toEqual([10, 15, 20, 85, 90])
    // O miolo do vídeo, fora dos trechos, não foi visitado
    expect(times.some((t) => t > 20 && t < 80)).toBe(false)
  })

  it('marcar um trecho depois de montar o hook já vale na extração seguinte', async () => {
    const ref = makeVideoRef(100)
    const { result } = renderHook(() => useAutoExtraction(ref))

    // O hook lê os trechos no momento da extração, não por seletor
    useFrameExtractorStore.setState({ segments: [{ start: 40, end: 44 }] })
    await act(async () => {
      await result.current.extract({ count: 3, startPct: 0, endPct: 100 })
    })

    expect(useFrameExtractorStore.getState().frames.map((f) => f.time)).toEqual([40, 42, 44])
  })

  it('isExtracting é false após conclusão', async () => {
    const ref = makeVideoRef(100)
    const { result } = renderHook(() => useAutoExtraction(ref))

    await act(async () => {
      await result.current.extract({ count: 2, startPct: 0, endPct: 100 })
    })

    expect(result.current.isExtracting).toBe(false)
  })
})
