import { FileDropZone } from './FileDropZone'

interface EmptyDropZoneProps {
  accept: string
  icon: string
  message: string
  onFile: (file: File) => void
}

/**
 * Tela inicial de upload — bloco centralizado com ícone e mensagem.
 * Antes duplicado nas três páginas de ferramenta.
 */
export function EmptyDropZone({ accept, icon, message, onFile }: EmptyDropZoneProps) {
  return (
    <div className="h-100 d-flex align-items-center justify-content-center p-3">
      <div style={{ width: '100%', maxWidth: 600 }}>
        <FileDropZone accept={accept} onFile={onFile}>
          <div className="d-flex flex-column align-items-center justify-content-center gap-3 py-5 border border-2 border-dashed rounded text-secondary">
            <i className={`fa-solid ${icon} fa-3x`} aria-hidden="true" />
            <p className="mb-0">{message}</p>
          </div>
        </FileDropZone>
      </div>
    </div>
  )
}
