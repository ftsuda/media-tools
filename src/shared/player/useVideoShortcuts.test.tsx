import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { useVideoShortcuts, type VideoShortcutHandlers } from './useVideoShortcuts'
import { useExportStore } from '../stores/exportStore'
import { makeController } from './testHarness'
import type { VideoController } from './useVideoController'

// T138 — um listener só, e nenhum efeito enquanto a exportação corre (D08).

function Harness({
  controller,
  handlers,
}: {
  controller: VideoController
  handlers: VideoShortcutHandlers
}) {
  useVideoShortcuts(controller, handlers)
  return (
    <div>
      <input aria-label="campo" />
      <input type="range" aria-label="barra" data-video-seek="true" />
      <button type="button">botão</button>
    </div>
  )
}

function press(key: string, target: EventTarget = window) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  target.dispatchEvent(event)
  return event
}

let controller: VideoController
let handlers: {
  markSegment: ReturnType<typeof vi.fn<(time: number) => void>>
  markStart: ReturnType<typeof vi.fn<(time: number) => void>>
  markEnd: ReturnType<typeof vi.fn<(time: number) => void>>
}

beforeEach(() => {
  useExportStore.getState().reset()
  controller = makeController({ duration: 12 })
  handlers = {
    markSegment: vi.fn<(time: number) => void>(),
    markStart: vi.fn<(time: number) => void>(),
    markEnd: vi.fn<(time: number) => void>(),
  }
  render(<Harness controller={controller} handlers={handlers} />)
})

describe('useVideoShortcuts', () => {
  it('← e → dão passo de quadro', () => {
    press('ArrowRight')
    expect(controller.stepForward).toHaveBeenCalled()
    press('ArrowLeft')
    expect(controller.stepBackward).toHaveBeenCalled()
  })

  it('Espaço reproduz e pausa', () => {
    press(' ')
    expect(controller.togglePlay).toHaveBeenCalled()
  })

  it('Home e End vão às pontas', () => {
    press('Home')
    expect(controller.seek).toHaveBeenCalledWith(0)
    press('End')
    expect(controller.seek).toHaveBeenCalledWith(12)
  })

  it('M marca o trecho na posição corrente', () => {
    controller.time.set(3.25)
    press('m')
    expect(handlers.markSegment).toHaveBeenCalledWith(3.25)
  })

  it('I e O marcam início e fim', () => {
    controller.time.set(5)
    press('i')
    press('o')
    expect(handlers.markStart).toHaveBeenCalledWith(5)
    expect(handlers.markEnd).toHaveBeenCalledWith(5)
  })

  it('ignora tudo com foco em campo de formulário', () => {
    const field = screen.getByLabelText('campo')
    field.focus()
    press('ArrowRight', field)
    press(' ', field)
    press('m', field)
    press('Home', field)
    expect(controller.stepForward).not.toHaveBeenCalled()
    expect(controller.togglePlay).not.toHaveBeenCalled()
    expect(controller.seek).not.toHaveBeenCalled()
    expect(handlers.markSegment).not.toHaveBeenCalled()
  })

  it('mas as setas funcionam na barra de posição — é o foco mais comum ao buscar', () => {
    const bar = screen.getByLabelText('barra')
    press('ArrowRight', bar)
    expect(controller.stepForward).toHaveBeenCalled()
  })

  it('Espaço num botão focado não vira play/pause — o clique já é a ação', () => {
    const button = screen.getByRole('button', { name: 'botão' })
    press(' ', button)
    expect(controller.togglePlay).not.toHaveBeenCalled()
  })

  it('nenhum efeito durante a exportação (D08)', () => {
    useExportStore.getState().start()
    press('ArrowRight')
    press(' ')
    press('m')
    press('End')
    expect(controller.stepForward).not.toHaveBeenCalled()
    expect(controller.togglePlay).not.toHaveBeenCalled()
    expect(controller.seek).not.toHaveBeenCalled()
    expect(handlers.markSegment).not.toHaveBeenCalled()
  })

  it('ignora combinações com modificador', () => {
    window.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', ctrlKey: true, bubbles: true }),
    )
    expect(controller.stepForward).not.toHaveBeenCalled()
  })

  it('impede o comportamento padrão do que trata', () => {
    expect(press('ArrowRight').defaultPrevented).toBe(true)
    expect(press('x').defaultPrevented).toBe(false)
  })
})

describe('useVideoShortcuts — sem vídeo', () => {
  it('marcar trechos continua valendo; o transporte não', () => {
    // Sem desmontar o harness do beforeEach haveria dois listeners, e o
    // primeiro consumiria o evento com preventDefault antes do segundo
    cleanup()
    const still = makeController({ hasVideo: false, duration: 8 })
    const stillHandlers = { markSegment: vi.fn() }
    render(<Harness controller={still} handlers={stillHandlers} />)

    press('ArrowRight')
    expect(still.stepForward).not.toHaveBeenCalled()
    press(' ')
    expect(still.togglePlay).not.toHaveBeenCalled()

    still.time.set(2)
    press('m')
    expect(stillHandlers.markSegment).toHaveBeenCalledWith(2)
  })
})
