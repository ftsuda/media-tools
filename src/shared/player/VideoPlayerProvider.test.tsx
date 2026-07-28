import { describe, it, expect, vi } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import {
  useVideoPlayerContext,
  useOptionalVideoPlayerContext,
  usePlayerTime,
} from './VideoPlayerProvider'
import { makeController, withPlayer } from './testHarness'

// T134 — os consumidores leem o controlador do contexto em vez de receberem o
// videoRef de mão em mão e anexarem os próprios listeners (DT-018).

function RefProbe() {
  const { videoRef, duration } = useVideoPlayerContext()
  return (
    <span data-testid="probe">
      {String(videoRef.current?.tagName ?? 'sem elemento')}/{duration}
    </span>
  )
}

function TimeProbe({ onRender }: { onRender?: () => void } = {}) {
  const time = usePlayerTime()
  onRender?.()
  return <span data-testid="time">{time}</span>
}

describe('VideoPlayerProvider', () => {
  it('entrega o mesmo controlador a qualquer consumidor', () => {
    const element = document.createElement('video')
    const controller = makeController({ videoRef: { current: element }, duration: 42 })
    render(withPlayer(controller, <RefProbe />))
    expect(screen.getByTestId('probe')).toHaveTextContent('VIDEO/42')
  })

  it('falha com mensagem clara fora do provider', () => {
    // O React registra o erro no console antes de propagá-lo
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      expect(() => render(<RefProbe />)).toThrow(/dentro de um <VideoPlayerProvider>/)
    } finally {
      spy.mockRestore()
    }
  })

  it('a variante opcional devolve null fora do provider', () => {
    function OptionalProbe() {
      return <span data-testid="probe">{String(useOptionalVideoPlayerContext())}</span>
    }
    render(<OptionalProbe />)
    expect(screen.getByTestId('probe')).toHaveTextContent('null')
  })
})

describe('usePlayerTime', () => {
  it('acompanha a fonte de tempo', () => {
    const controller = makeController()
    render(withPlayer(controller, <TimeProbe />))
    expect(screen.getByTestId('time')).toHaveTextContent('0')
    act(() => controller.time.set(2.5))
    expect(screen.getByTestId('time')).toHaveTextContent('2.5')
  })

  it('re-renderiza só quem assinou, e não a árvore inteira (DT-020)', () => {
    const controller = makeController()
    let outerRenders = 0
    let innerRenders = 0

    function Outer() {
      outerRenders++
      return <TimeProbe onRender={() => innerRenders++} />
    }

    render(withPlayer(controller, <Outer />))
    const outerBaseline = outerRenders
    const innerBaseline = innerRenders

    act(() => controller.time.set(1))
    act(() => controller.time.set(2))

    expect(innerRenders).toBe(innerBaseline + 2)
    expect(outerRenders).toBe(outerBaseline)
  })
})
