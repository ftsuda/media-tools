interface ExportProgressProps {
  /** `true` enquanto a exportação corre. */
  active: boolean
  /** Progresso de 0 a 1. */
  progress: number
  /** Mensagem de falha já pronta para exibição. */
  error: string | null
}

/**
 * Progresso e falha da exportação — o mesmo bloco nas duas ferramentas (T127).
 *
 * A gravação em tempo real não tinha progresso a mostrar: durava o tempo do
 * trecho e só. A exportação offline sabe quantos quadros faltam, e a falha
 * aparece na página em vez de num `alert()`.
 */
export function ExportProgress({ active, progress, error }: ExportProgressProps) {
  if (!active && !error) return null

  const percent = Math.round(progress * 100)

  return (
    <div className="d-flex flex-column gap-1">
      {active && (
        <div className="d-flex align-items-center gap-2">
          <div className="progress flex-grow-1" style={{ height: 6 }}>
            <div
              className="progress-bar progress-bar-striped progress-bar-animated"
              role="progressbar"
              style={{ width: `${percent}%` }}
              aria-label="Progresso da exportação"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
            />
          </div>
          <span className="small text-secondary font-monospace">{percent}%</span>
        </div>
      )}

      {error && (
        <p className="text-danger small mb-0" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
