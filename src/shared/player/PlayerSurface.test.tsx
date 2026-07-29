import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { PlayerSurface } from './PlayerSurface'
import { makeController, withPlayer } from './testHarness'

// T135 — a mesma superfície nas duas ferramentas, decidida por prop.

describe('PlayerSurface', () => {
  it('modo vídeo: o elemento aparece', () => {
    render(withPlayer(makeController(), <PlayerSurface />))
    const video = screen.getByLabelText('Vídeo')
    expect(video).toBeInTheDocument()
    expect(video).not.toHaveStyle({ display: 'none' })
  })

  it('modo vídeo: respeita a altura máxima pedida', () => {
    render(withPlayer(makeController(), <PlayerSurface maxHeight="45vh" />))
    expect(screen.getByLabelText('Vídeo')).toHaveStyle({ maxHeight: '45vh' })
  })

  it('modo canvas: o elemento continua na árvore, mas oculto', () => {
    render(
      withPlayer(
        makeController(),
        <PlayerSurface surface="canvas">
          <canvas aria-label="Canvas de edição" />
        </PlayerSurface>,
      ),
    )
    // O <video> segue existindo: é a fonte de imagem do canvas
    expect(screen.getByLabelText('Vídeo')).toHaveStyle({ display: 'none' })
    expect(screen.getByLabelText('Canvas de edição')).toBeInTheDocument()
  })

  it('sem URL não monta elemento nenhum — a mídia é uma imagem (T129a)', () => {
    render(
      withPlayer(
        makeController({ url: null, hasVideo: false }),
        <PlayerSurface surface="canvas">
          <canvas aria-label="Canvas de edição" />
        </PlayerSurface>,
      ),
    )
    expect(screen.queryByLabelText('Vídeo')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Canvas de edição')).toBeInTheDocument()
  })

  // T155 — a superfície crescia para toda a sobra da coluna, empurrando os
  // controles para o rodapé da janela com um vazio no meio
  it('modo canvas: a superfície não estica além do conteúdo', () => {
    render(
      withPlayer(
        makeController(),
        <PlayerSurface surface="canvas">
          <canvas aria-label="Canvas de edição" />
        </PlayerSurface>,
      ),
    )
    const surface = screen.getByLabelText('Canvas de edição').parentElement!
    expect(surface).not.toHaveClass('flex-grow-1')
    expect(surface).toHaveClass('flex-shrink-0')
    // Continua rolando: com zoom o canvas fica maior que a coluna
    expect(surface).toHaveClass('overflow-auto')
  })

  it('aponta o src recebido do controlador', () => {
    render(withPlayer(makeController({ url: 'blob:xyz' }), <PlayerSurface />))
    expect(screen.getByLabelText('Vídeo')).toHaveAttribute('src', 'blob:xyz')
  })
})
