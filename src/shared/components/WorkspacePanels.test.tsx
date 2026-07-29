import { render, screen } from '@testing-library/react'
import { WorkspacePanels } from './WorkspacePanels'

// Fase C — casca de painéis: toolbar opcional, centro e painel lateral do modo

describe('WorkspacePanels', () => {
  it('renderiza centro e painel lateral', () => {
    render(
      <WorkspacePanels
        center={<div>conteúdo central</div>}
        side={<div>controles do modo</div>}
      />,
    )

    expect(screen.getByText('conteúdo central')).toBeInTheDocument()
    expect(screen.getByText('controles do modo')).toBeInTheDocument()
  })

  it('painel lateral é um complementary com rótulo acessível', () => {
    render(
      <WorkspacePanels
        center={<div />}
        side={<div />}
        sideLabel="Controles do CropLab"
      />,
    )

    expect(
      screen.getByRole('complementary', { name: 'Controles do CropLab' }),
    ).toBeInTheDocument()
  })

  it('usa rótulo padrão quando sideLabel não é informado', () => {
    render(<WorkspacePanels center={<div />} side={<div />} />)

    expect(
      screen.getByRole('complementary', { name: 'Painel da ferramenta' }),
    ).toBeInTheDocument()
  })

  // T154 — o centro é onde a mídia aparece: 9 colunas contra 3 do painel
  it('o centro ocupa três quartos da largura em telas largas', () => {
    render(<WorkspacePanels center={<div>centro</div>} side={<div />} />)

    const center = screen.getByText('centro').parentElement
    expect(center).toHaveClass('col-xl-9')
    expect(screen.getByRole('complementary')).toHaveClass('col-xl-3')
  })

  // T156 — as duas colunas rolam por conta própria. O centro era
  // `overflow: hidden`: o que não coubesse era cortado, e rolar o painel de
  // controles não ajudava a alcançá-lo
  it('cada coluna rola por conta própria', () => {
    render(<WorkspacePanels center={<div>centro</div>} side={<div />} />)

    const center = screen.getByText('centro').parentElement!
    expect(center).toHaveClass('overflow-auto')
    expect(center).not.toHaveStyle({ overflow: 'hidden' })
    expect(screen.getByRole('complementary')).toHaveClass('overflow-auto')
  })

  it('renderiza a toolbar quando informada', () => {
    render(
      <WorkspacePanels
        toolbar={<button type="button">Ação da toolbar</button>}
        center={<div />}
        side={<div />}
      />,
    )

    expect(screen.getByRole('button', { name: 'Ação da toolbar' })).toBeInTheDocument()
  })

  it('não renderiza a linha da toolbar sem a prop', () => {
    const { container } = render(<WorkspacePanels center={<div />} side={<div />} />)

    // Apenas o wrapper externo + linha dos painéis
    expect(container.firstElementChild?.childElementCount).toBe(1)
  })
})
