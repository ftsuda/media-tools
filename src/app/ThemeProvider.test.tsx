import { render } from '@testing-library/react'
import { ThemeProvider } from './ThemeProvider'

describe('ThemeProvider', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  it('aplica tema escuro por padrão', () => {
    render(<ThemeProvider><div /></ThemeProvider>)
    expect(document.documentElement).toHaveAttribute('data-bs-theme', 'dark')
  })

  it('restaura o tema salvo no localStorage', () => {
    localStorage.setItem('mt_theme', 'light')
    render(<ThemeProvider><div /></ThemeProvider>)
    expect(document.documentElement).toHaveAttribute('data-bs-theme', 'light')
  })

  it('renderiza os filhos normalmente', () => {
    const { getByText } = render(
      <ThemeProvider><span>conteúdo</span></ThemeProvider>
    )
    expect(getByText('conteúdo')).toBeInTheDocument()
  })
})
