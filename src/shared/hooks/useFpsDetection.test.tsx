import { render, screen, fireEvent, act } from '@testing-library/react'
import { useRef } from 'react'
import { useFpsDetection } from './useFpsDetection'

type FrameCallback = (now: DOMHighResTimeStamp, metadata: { mediaTime: number }) => void

function Harness() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const { detectedFps, isDetecting } = useFpsDetection(videoRef)
  return (
    <div>
      <video ref={videoRef} data-testid="video" />
      <span data-testid="fps">{detectedFps ?? 'null'}</span>
      <span data-testid="detecting">{String(isDetecting)}</span>
    </div>
  )
}

describe('useFpsDetection', () => {
  let capturedCallbacks: FrameCallback[]

  beforeEach(() => {
    capturedCallbacks = []
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.mocked(HTMLVideoElement.prototype.requestVideoFrameCallback).mockImplementation(
      (cb: any) => {
        capturedCallbacks.push(cb as FrameCallback)
        return capturedCallbacks.length
      },
    )
    vi.mocked(HTMLVideoElement.prototype.cancelVideoFrameCallback).mockClear()
  })

  it('inicializa com detectedFps=null e isDetecting=false', () => {
    render(<Harness />)
    expect(screen.getByTestId('fps').textContent).toBe('null')
    expect(screen.getByTestId('detecting').textContent).toBe('false')
  })

  it('define isDetecting=true após loadedmetadata', async () => {
    render(<Harness />)
    await act(async () =>
      fireEvent(screen.getByTestId('video'), new Event('loadedmetadata')),
    )
    expect(screen.getByTestId('detecting').textContent).toBe('true')
  })

  it('detecta 30 fps a partir de 11 amostras em intervalos de 1/30s', async () => {
    render(<Harness />)
    await act(async () =>
      fireEvent(screen.getByTestId('video'), new Event('loadedmetadata')),
    )

    // Simula 11 frames a 30 fps (mediaTime incrementa 1/30 por frame)
    for (let i = 0; i < 11; i++) {
      await act(async () => {
        const cb = capturedCallbacks[capturedCallbacks.length - 1]
        cb?.(i * (1000 / 30), { mediaTime: i / 30 })
      })
    }

    expect(screen.getByTestId('fps').textContent).toBe('30')
    expect(screen.getByTestId('detecting').textContent).toBe('false')
  })

  it('detecta 24 fps a partir de 11 amostras em intervalos de 1/24s', async () => {
    render(<Harness />)
    await act(async () =>
      fireEvent(screen.getByTestId('video'), new Event('loadedmetadata')),
    )

    for (let i = 0; i < 11; i++) {
      await act(async () => {
        const cb = capturedCallbacks[capturedCallbacks.length - 1]
        cb?.(i * (1000 / 24), { mediaTime: i / 24 })
      })
    }

    expect(screen.getByTestId('fps').textContent).toBe('24')
  })
})
