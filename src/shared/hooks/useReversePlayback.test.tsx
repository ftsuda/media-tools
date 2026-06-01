import { render, screen, fireEvent, act } from '@testing-library/react'
import { useRef } from 'react'
import { useReversePlayback } from './useReversePlayback'

function Harness({ fps = 30 }: { fps?: number }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const { isReversing, startReverse, stopReverse } = useReversePlayback(videoRef, fps)
  return (
    <div>
      <video ref={videoRef} data-testid="video" />
      <span data-testid="reversing">{String(isReversing)}</span>
      <button onClick={startReverse}>start</button>
      <button onClick={stopReverse}>stop</button>
    </div>
  )
}

describe('useReversePlayback', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.mocked(HTMLVideoElement.prototype.pause).mockClear()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('inicializa com isReversing=false', () => {
    render(<Harness />)
    expect(screen.getByTestId('reversing').textContent).toBe('false')
  })

  it('define isReversing=true após startReverse()', async () => {
    render(<Harness />)
    const video = screen.getByTestId('video') as HTMLVideoElement
    Object.defineProperty(video, 'currentTime', { value: 5, writable: true, configurable: true })
    Object.defineProperty(video, 'duration', { value: 10, configurable: true })
    await act(async () => fireEvent.click(screen.getByText('start')))
    expect(screen.getByTestId('reversing').textContent).toBe('true')
  })

  it('pausa o vídeo ao iniciar reverse', async () => {
    render(<Harness />)
    const video = screen.getByTestId('video') as HTMLVideoElement
    Object.defineProperty(video, 'currentTime', { value: 5, writable: true, configurable: true })
    await act(async () => fireEvent.click(screen.getByText('start')))
    expect(HTMLVideoElement.prototype.pause).toHaveBeenCalled()
  })

  it('decrementa currentTime no intervalo correto para o fps', async () => {
    render(<Harness fps={30} />)
    const video = screen.getByTestId('video') as HTMLVideoElement
    Object.defineProperty(video, 'currentTime', { value: 5, writable: true, configurable: true })
    Object.defineProperty(video, 'duration', { value: 10, configurable: true })

    await act(async () => fireEvent.click(screen.getByText('start')))
    await act(async () => vi.advanceTimersByTime(Math.ceil(1000 / 30) + 1))

    expect(video.currentTime).toBeCloseTo(5 - 1 / 30, 3)
  })

  it('define isReversing=false após stopReverse()', async () => {
    render(<Harness />)
    const video = screen.getByTestId('video') as HTMLVideoElement
    Object.defineProperty(video, 'currentTime', { value: 5, writable: true, configurable: true })
    await act(async () => fireEvent.click(screen.getByText('start')))
    await act(async () => fireEvent.click(screen.getByText('stop')))
    expect(screen.getByTestId('reversing').textContent).toBe('false')
  })

  it('para automaticamente quando currentTime chega a 0', async () => {
    render(<Harness fps={30} />)
    const video = screen.getByTestId('video') as HTMLVideoElement
    Object.defineProperty(video, 'currentTime', { value: 0.01, writable: true, configurable: true })
    Object.defineProperty(video, 'duration', { value: 10, configurable: true })

    await act(async () => fireEvent.click(screen.getByText('start')))
    await act(async () => vi.advanceTimersByTime(1000))

    expect(screen.getByTestId('reversing').textContent).toBe('false')
  })
})
