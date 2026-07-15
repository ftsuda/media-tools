import { NavLink, Outlet } from 'react-router-dom'
import { ThemeToggle } from '../shared/components/ThemeToggle'

const NAV_LINKS = [
  { to: '/frames', label: 'Frame Extractor' },
  { to: '/crop', label: 'CropLab' },
  { to: '/textart', label: 'TextArt' },
] as const

export function AppLayout() {
  return (
    <div className="d-flex flex-column vh-100">
      <header className="d-flex align-items-center justify-content-between px-3 py-2 border-bottom">
        <h1 className="h5 mb-0">Media Tools</h1>
        <ThemeToggle />
      </header>

      <nav className="nav nav-tabs px-3" aria-label="Ferramentas">
        {NAV_LINKS.map(({ to, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
          >
            {label}
          </NavLink>
        ))}
      </nav>

      <main className="flex-grow-1 overflow-auto d-flex flex-column">
        <Outlet />
      </main>
    </div>
  )
}
