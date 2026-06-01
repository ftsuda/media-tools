import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ThemeProvider } from '../../app/ThemeProvider'
import { ThemeToggle } from './ThemeToggle'

function renderWithTheme() {
  return render(
    <ThemeProvider>
      <ThemeToggle />
    </ThemeProvider>,
  )
}

describe('ThemeToggle', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  it('renderiza um botão de alternância de tema', () => {
    renderWithTheme()
    expect(screen.getByRole('button')).toBeInTheDocument()
  })

  it('alterna de dark para light ao clicar', async () => {
    renderWithTheme()
    await userEvent.click(screen.getByRole('button'))
    expect(document.documentElement).toHaveAttribute('data-bs-theme', 'light')
  })

  it('alterna de light para dark ao clicar duas vezes', async () => {
    renderWithTheme()
    const btn = screen.getByRole('button')
    await userEvent.click(btn)
    await userEvent.click(btn)
    expect(document.documentElement).toHaveAttribute('data-bs-theme', 'dark')
  })

  it('persiste o tema no localStorage após toggle', async () => {
    renderWithTheme()
    await userEvent.click(screen.getByRole('button'))
    expect(localStorage.getItem('mt_theme')).toBe('light')
  })
})
