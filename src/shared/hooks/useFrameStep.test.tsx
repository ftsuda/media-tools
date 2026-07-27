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
  it('avança para o centro do próximo frame ao chamar stepForward()', () => {
    // t=1s em 30fps é a divisa do frame 30 → alvo = centro do frame 31
    render(<Harness fps={30} initial={1} duration={10} />)
    fireEvent.click(screen.getByText('forward'))
    expect(getVideoTime(screen)).toBeCloseTo(31.5 / 30, 5)
  })

  it('recua para o centro do frame anterior ao chamar stepBackward()', () => {
    // t=2s em 30fps é a divisa do frame 60 → alvo = centro do frame 59
    render(<Harness fps={30} initial={2} />)
    fireEvent.click(screen.getByText('backward'))
    expect(getVideoTime(screen)).toBeCloseTo(59.5 / 30, 5)
  })

  it('mira o centro mesmo partindo de um tempo ligeiramente antes da divisa', () => {
    // Erro de ponto flutuante típico: 0.9999999 ainda exibe o frame 29;
    // avançar deve mostrar o frame 30 (centro em 30.5/30), não "ficar parado"
    render(<Harness fps={30} initial={0.9999999} duration={10} />)
    fireEvent.click(screen.getByText('forward'))
    expect(getVideoTime(screen)).toBeCloseTo(30.5 / 30, 5)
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
    // t=1s em 24fps é a divisa do frame 24 → alvo = centro do frame 25
    render(<Harness fps={24} initial={1} duration={100} />)
    fireEvent.click(screen.getByText('forward'))
    expect(getVideoTime(screen)).toBeCloseTo(25.5 / 24, 5)
  })
})
