import { render, screen, fireEvent } from '@testing-library/react'
import { useRef } from 'react'
import { useFrameStep } from './useFrameStep'

function Harness({ fps = 30, initial = 1, duration = 10 }: { fps?: number; initial?: number; duration?: number }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const { stepForward, stepBackward } = useFrameStep(videoRef, fps)
  return (
    <div>
      <video
        ref={videoRef}
        data-testid="video"
        onLoadedMetadata={() => {}}
      />
      <button onClick={() => {
        if (videoRef.current) {
          Object.defineProperty(videoRef.current, 'currentTime', { value: initial, writable: true, configurable: true })
          Object.defineProperty(videoRef.current, 'duration', { value: duration, configurable: true })
        }
        stepForward()
      }}>
        forward
      </button>
      <button onClick={() => {
        if (videoRef.current) {
          Object.defineProperty(videoRef.current, 'currentTime', { value: initial, writable: true, configurable: true })
          Object.defineProperty(videoRef.current, 'duration', { value: duration, configurable: true })
        }
        stepBackward()
      }}>
        backward
      </button>
    </div>
  )
}

function getVideoTime(screen: typeof import('@testing-library/react').screen) {
  return (screen.getByTestId('video') as HTMLVideoElement).currentTime
}

describe('useFrameStep', () => {
  it('avança 1/fps ao chamar stepForward()', () => {
    render(<Harness fps={30} initial={1} duration={10} />)
    fireEvent.click(screen.getByText('forward'))
    expect(getVideoTime(screen)).toBeCloseTo(1 + 1 / 30, 5)
  })

  it('recua 1/fps ao chamar stepBackward()', () => {
    render(<Harness fps={30} initial={2} />)
    fireEvent.click(screen.getByText('backward'))
    expect(getVideoTime(screen)).toBeCloseTo(2 - 1 / 30, 5)
  })

  it('não ultrapassa a duração do vídeo', () => {
    render(<Harness fps={30} initial={9.99} duration={10} />)
    fireEvent.click(screen.getByText('forward'))
    expect(getVideoTime(screen)).toBeLessThanOrEqual(10)
  })

  it('não vai abaixo de 0', () => {
    render(<Harness fps={30} initial={0.01} />)
    fireEvent.click(screen.getByText('backward'))
    expect(getVideoTime(screen)).toBeGreaterThanOrEqual(0)
  })

  it('funciona com fps diferente de 30', () => {
    render(<Harness fps={24} initial={1} duration={100} />)
    fireEvent.click(screen.getByText('forward'))
    expect(getVideoTime(screen)).toBeCloseTo(1 + 1 / 24, 5)
  })
})
