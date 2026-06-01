import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { AppLayout } from './AppLayout'

function makeRouter(initialPath = '/frames') {
  return createMemoryRouter(
    [
      {
        path: '/',
        element: <AppLayout />,
        children: [
          { path: 'frames', element: <div>frames</div> },
          { path: 'crop', element: <div>crop</div> },
          { path: 'textart', element: <div>textart</div> },
        ],
      },
    ],
    { initialEntries: [initialPath] },
  )
}

describe('AppLayout', () => {
  it('exibe os 3 links de navegação', () => {
    render(<RouterProvider router={makeRouter()} />)
    expect(screen.getByRole('link', { name: /frame extractor/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /croplab/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /textart/i })).toBeInTheDocument()
  })

  it('marca a aba /frames como ativa (aria-current=page)', () => {
    render(<RouterProvider router={makeRouter('/frames')} />)
    expect(screen.getByRole('link', { name: /frame extractor/i })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })

  it('não marca outras abas como ativas em /frames', () => {
    render(<RouterProvider router={makeRouter('/frames')} />)
    expect(screen.getByRole('link', { name: /croplab/i })).not.toHaveAttribute(
      'aria-current',
      'page',
    )
  })

  it('marca /crop como ativa quando na rota /crop', () => {
    render(<RouterProvider router={makeRouter('/crop')} />)
    expect(screen.getByRole('link', { name: /croplab/i })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })

  it('renderiza o conteúdo filho via Outlet', () => {
    render(<RouterProvider router={makeRouter('/frames')} />)
    expect(screen.getByText('frames')).toBeInTheDocument()
  })
})
