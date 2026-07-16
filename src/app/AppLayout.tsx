import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { ThemeToggle } from '../shared/components/ThemeToggle'
import { useAssetStore } from '../shared/stores/assetStore'
import { useAssetPersistence } from '../shared/stores/assetPersistence'
import { AssetBin } from './AssetBin'

const NAV_LINKS = [
  { to: '/frames', label: 'Frame Extractor', icon: 'fa-film' },
  { to: '/crop', label: 'CropLab', icon: 'fa-crop-simple' },
  { to: '/textart', label: 'TextArt', icon: 'fa-font' },
] as const

export function AppLayout() {
  const [binOpen, setBinOpen] = useState(true)
  const assetCount = useAssetStore((s) => s.assets.length)
  useAssetPersistence()

  return (
    <div className="d-flex flex-column vh-100">
      <header className="d-flex align-items-center gap-3 px-3 py-2 border-bottom flex-wrap">
        <h1 className="h5 mb-0">Media Tools</h1>

        <nav className="btn-group" aria-label="Ferramentas">
          {NAV_LINKS.map(({ to, label, icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `btn btn-sm ${isActive ? 'btn-primary' : 'btn-outline-secondary'}`
              }
            >
              <i className={`fa-solid ${icon} me-1`} aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="ms-auto d-flex align-items-center gap-2">
          <button
            type="button"
            className={`btn btn-sm ${binOpen ? 'btn-secondary' : 'btn-outline-secondary'}`}
            onClick={() => setBinOpen((v) => !v)}
            aria-label="Mostrar ou ocultar assets"
            aria-pressed={binOpen}
            title="Assets da sessão"
          >
            <i className="fa-solid fa-layer-group me-1" aria-hidden="true" />
            Assets
            {assetCount > 0 && <span className="badge bg-primary ms-1">{assetCount}</span>}
          </button>
          <ThemeToggle />
        </div>
      </header>

      <div className="d-flex flex-grow-1" style={{ minHeight: 0 }}>
        {binOpen && (
          <aside
            className="border-end flex-shrink-0 overflow-auto"
            style={{ width: 240 }}
            aria-label="Assets da sessão"
          >
            <AssetBin />
          </aside>
        )}

        <main className="flex-grow-1 overflow-auto d-flex flex-column">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
