import type { ReactNode } from 'react'

interface WorkspacePanelsProps {
  /** Barra de ações opcional acima dos painéis. */
  toolbar?: ReactNode
  /** Painel central: viewer/canvas da ferramenta ativa. */
  center: ReactNode
  /** Painel contextual à direita: controles do modo ativo. */
  side: ReactNode
  /** Rótulo acessível do painel lateral. */
  sideLabel?: string
}

/**
 * Casca de painéis do workspace (Fase C): centro com o viewer/canvas e
 * painel contextual do modo ativo à direita — em telas menores o painel
 * empilha abaixo do centro. O bin de assets à esquerda vive na AppLayout.
 */
export function WorkspacePanels({
  toolbar,
  center,
  side,
  sideLabel = 'Painel da ferramenta',
}: WorkspacePanelsProps) {
  return (
    <div className="h-100 d-flex flex-column px-3 py-2" style={{ gap: 8 }}>
      {toolbar && (
        <div className="d-flex align-items-center gap-2 flex-wrap flex-shrink-0">
          {toolbar}
        </div>
      )}

      <div className="flex-grow-1" style={{ minHeight: 0 }}>
        <div className="row g-2 h-100">
          {/* 9/3, e não 8/4: o centro é onde o vídeo, o canvas e a grade de
              quadros aparecem; o painel lateral é uma coluna de controles, que
              cabe em menos espaço sem quebrar */}
          <div
            className="col-12 col-xl-9 d-flex flex-column"
            style={{ minHeight: 0, overflow: 'hidden' }}
          >
            {center}
          </div>

          <aside
            className="col-12 col-xl-3 d-flex flex-column gap-3 overflow-auto"
            style={{ minHeight: 0 }}
            aria-label={sideLabel}
          >
            {side}
          </aside>
        </div>
      </div>
    </div>
  )
}
