import { useEffect, useState } from 'react'
import { useStoryboardStore } from '../store/storyboardStore'
import { downloadStoryboard } from '../utils/buildStoryboard'
import type { StoryboardItem } from '../../../types'

function StoryboardThumb({ item }: { item: StoryboardItem }) {
  const [url, setUrl] = useState('')

  useEffect(() => {
    const objectUrl = URL.createObjectURL(item.blob)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [item])

  if (!url) return null

  return (
    <img
      src={url}
      alt=""
      className="rounded"
      style={{ width: 72, height: 48, objectFit: 'cover' }}
    />
  )
}

/**
 * Galeria de recortes acumulados para o storyboard: cada item pode ser
 * marcado (para restringir o download combinado) ou removido individualmente.
 * Persiste entre trocas de imagem no CropLab (ver storyboardStore).
 */
export function StoryboardPanel() {
  const items = useStoryboardStore((s) => s.items)
  const checkedIds = useStoryboardStore((s) => s.checkedIds)
  const removeItem = useStoryboardStore((s) => s.removeItem)
  const toggleChecked = useStoryboardStore((s) => s.toggleChecked)

  if (items.length === 0) return null

  async function handleDownload() {
    const targets = checkedIds.length > 0 ? items.filter((i) => checkedIds.includes(i.id)) : items
    await downloadStoryboard(targets)
  }

  const downloadCount = checkedIds.length > 0 ? checkedIds.length : items.length

  return (
    <div>
      <p className="small text-secondary mb-2">Storyboard ({items.length})</p>

      <div className="d-flex flex-wrap gap-2 mb-2" role="list" aria-label="Imagens do storyboard">
        {items.map((item) => (
          <div key={item.id} className="position-relative" role="listitem">
            <input
              type="checkbox"
              className="form-check-input position-absolute"
              style={{ top: 4, left: 4, zIndex: 1 }}
              checked={checkedIds.includes(item.id)}
              aria-label={`Selecionar ${item.name} para o storyboard`}
              onChange={() => toggleChecked(item.id)}
            />
            <StoryboardThumb item={item} />
            <button
              type="button"
              className="btn btn-sm btn-outline-danger position-absolute p-0 d-flex align-items-center justify-content-center"
              style={{ top: 4, right: 4, width: 20, height: 20, lineHeight: 1 }}
              onClick={() => removeItem(item.id)}
              aria-label={`Remover ${item.name} do storyboard`}
              title="Remover"
            >
              <i className="fa-solid fa-xmark" aria-hidden="true" style={{ fontSize: 10 }} />
            </button>
          </div>
        ))}
      </div>

      <button
        type="button"
        className="btn btn-sm btn-primary"
        onClick={handleDownload}
        aria-label="Baixar storyboard"
        title="Baixa um único arquivo com as imagens do storyboard lado a lado"
      >
        <i className="fa-solid fa-table-cells" aria-hidden="true" />
        {' '}Baixar storyboard ({downloadCount})
      </button>
    </div>
  )
}
