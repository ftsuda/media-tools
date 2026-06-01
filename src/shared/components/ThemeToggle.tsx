import { useTheme } from '../../app/ThemeProvider'

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme()
  return (
    <button
      type="button"
      className="btn btn-sm btn-outline-secondary"
      onClick={toggleTheme}
      aria-label="Alternar tema"
      title={theme === 'dark' ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
    >
      <i className={`fa-solid fa-${theme === 'dark' ? 'sun' : 'moon'}`} aria-hidden="true" />
    </button>
  )
}
