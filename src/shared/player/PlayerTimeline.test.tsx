import { describe, it, expect } from 'vitest'
import { render, screen, act, fireEvent } from '@testing-library/react'
import { PlayerTimeline } from './PlayerTimeline'
import { makeController, withPlayer } from './testHarness'

// T137 — uma barra só (DT-019). Antes eram duas para o mesmo vídeo, ambas
// marcadas com data-video-seek, e qual delas respondia ao teclado dependia de
// onde estava o foco.

const SEGMENTS = [
  { start: 2, end: 4 },
  { start: 6, end: 10 },
]

describe('PlayerTimeline', () => {
  it('há uma única barra de busca na árvore', () => {
    render(withPlayer(makeController(), <PlayerTimeline segments={[]} />))
    expect(screen.getAllByRole('slider')).toHaveLength(1)
    expect(document.querySelectorAll('[data-video-seek]')).toHaveLength(1)
  })

  it('desenha uma marca por trecho, na posição proporcional', () => {
    render(withPlayer(makeController({ duration: 20 }), <PlayerTimeline segments={SEGMENTS} />))
    const marks = screen.getAllByRole('mark')
    expect(marks).toHaveLength(2)
    // 2/20 = 10% de início, (4-2)/20 = 10% de largura
    expect(marks[0]).toHaveStyle({ left: '10%', width: '10%' })
    expect(marks[1]).toHaveStyle({ left: '30%', width: '20%' })
  })

  it('não divide por zero enquanto a duração é desconhecida', () => {
    render(withPlayer(makeController({ duration: 0 }), <PlayerTimeline segments={SEGMENTS} />))
    expect(screen.getAllByRole('mark')[0]).toHaveStyle({ left: '0%', width: '0%' })
  })

  it('arrastar a barra chama seek', () => {
    const controller = makeController({ duration: 20 })
    render(withPlayer(controller, <PlayerTimeline segments={[]} />))
    fireEvent.change(screen.getByRole('slider'), { target: { value: '7.5' } })
    expect(controller.seek).toHaveBeenCalledWith(7.5)
  })

  it('acompanha o relógio sem que a página precise re-renderizar', () => {
    const controller = makeController({ duration: 20 })
    render(withPlayer(controller, <PlayerTimeline segments={[]} />))
    act(() => controller.time.set(3))
    expect(screen.getByRole('slider')).toHaveValue('3')
  })

  it('o passo é 1/fps do controlador, e não um 0,01 fixo (DT-019)', () => {
    render(withPlayer(makeController({ fps: 25 }), <PlayerTimeline segments={[]} />))
    expect(screen.getByRole('slider')).toHaveAttribute('step', String(1 / 25))
  })
})
