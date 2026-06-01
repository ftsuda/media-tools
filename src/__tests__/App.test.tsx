import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { ThemeProvider } from '../app/ThemeProvider'
import { routes } from '../app/routes'

// createBrowserRouter usa fetch internamente (undici) e falha em jsdom.
// Para o teste de integração do App usa-se createMemoryRouter com as mesmas routes.
function renderApp(initialPath = '/frames') {
  const router = createMemoryRouter(routes, { initialEntries: [initialPath] })
  render(
    <ThemeProvider>
      <RouterProvider router={router} />
    </ThemeProvider>,
  )
}

describe('App (integração)', () => {
  beforeEach(() => localStorage.clear())

  it('renderiza a navegação principal com as 3 abas', () => {
    renderApp()
    expect(screen.getByRole('link', { name: /frame extractor/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /croplab/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /textart/i })).toBeInTheDocument()
  })

  it('aplica tema escuro por padrão no documento', () => {
    renderApp()
    expect(document.documentElement).toHaveAttribute('data-bs-theme', 'dark')
  })
})
