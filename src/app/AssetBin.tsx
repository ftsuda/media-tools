import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAssetStore, type Asset } from '../shared/stores/assetStore'
import { deliverMediaToTool } from '../shared/utils/sendMediaToTool'
import { downloadBlob } from '../shared/utils/download'
import type { SourceTool } from '../shared/stores/mediaStore'

const TOOL_PATH: Record<SourceTool, string> = {
  frames: '/frames',
  crop: '/crop',
  textart: '/textart',
}

const ORIGIN_BADGE: Record<Asset['origin'], { label: string; className: string }> = {
  upload: { label: 'upload', className: 'bg-secondary' },
  frame: { label: 'frame', className: 'bg-info text-dark' },
  crop: { label: 'crop', className: 'bg-warning text-dark' },
}

function AssetThumb({ asset }: { asset: Asset }) {
  const [url, setUrl] = useState('')

  useEffect(() => {
    if (asset.mediaType !== 'image') return
    const objectUrl = URL.createObjectURL(asset.blob)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [asset])

  if (asset.mediaType === 'image' && url) {
    return (
      <img
        src={url}
        alt=""
        className="rounded flex-shrink-0"
        style={{ width: 48, height: 32, objectFit: 'cover' }}
      />
    )
  }

  return (
    <div
      className="d-flex align-items-center justify-content-center rounded flex-shrink-0 bg-body-secondary text-secondary"
      style={{ width: 48, height: 32 }}
    >
      <i
        className={`fa-solid ${asset.mediaType === 'video' ? 'fa-film' : 'fa-file'}`}
        aria-hidden="true"
      />
    </div>
  )
}

interface AssetItemProps {
  asset: Asset
  onOpen: (asset: Asset, tool: SourceTool) => void
  onRemove: (id: string) => void
}

function AssetItem({ asset, onOpen, onRemove }: AssetItemProps) {
  const badge = ORIGIN_BADGE[asset.origin]
  const isVideo = asset.mediaType === 'video'

  return (
    <div className="border rounded p-2 d-flex flex-column gap-2" role="listitem">
      <div className="d-flex align-items-center gap-2">
        <AssetThumb asset={asset} />
        <div className="flex-grow-1" style={{ minWidth: 0 }}>
          <div className="small text-truncate" title={asset.name}>{asset.name}</div>
          <span className={`badge ${badge.className}`}>{badge.label}</span>
        </div>
      </div>

      <div className="d-flex gap-1 flex-wrap">
        {isVideo ? (
          <button
            type="button"
            className="btn btn-sm btn-outline-primary"
            onClick={() => onOpen(asset, 'frames')}
            aria-label={`Abrir ${asset.name} no Frame Extractor`}
            title="Extrair frames"
          >
            <i className="fa-solid fa-film" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-sm btn-outline-primary"
            onClick={() => onOpen(asset, 'crop')}
            aria-label={`Abrir ${asset.name} no CropLab`}
            title="Recortar"
          >
            <i className="fa-solid fa-crop-simple" aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          className="btn btn-sm btn-outline-primary"
          onClick={() => onOpen(asset, 'textart')}
          aria-label={`Abrir ${asset.name} no TextArt`}
          title="Anotar"
        >
          <i className="fa-solid fa-font" aria-hidden="true" />
        </button>

        <div className="ms-auto d-flex gap-1">
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={() => downloadBlob(asset.blob, asset.name)}
            aria-label={`Baixar ${asset.name}`}
            title="Baixar"
          >
            <i className="fa-solid fa-download" aria-hidden="true" />
          </button>
          <button
            type="button"
            className="btn btn-sm btn-outline-danger"
            onClick={() => onRemove(asset.id)}
            aria-label={`Remover ${asset.name}`}
            title="Remover"
          >
            <i className="fa-solid fa-trash" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  )
}

/**
 * Painel lateral do workspace: lista as mídias da sessão
 * (uploads, frames enviados, crops gerados) e permite abrir
 * qualquer uma em qualquer ferramenta compatível.
 */
export function AssetBin() {
  const assets = useAssetStore((s) => s.assets)
  const removeAsset = useAssetStore((s) => s.removeAsset)
  const navigate = useNavigate()

  async function handleOpen(asset: Asset, tool: SourceTool) {
    await deliverMediaToTool(
      { blob: asset.blob, name: asset.name, mediaType: asset.mediaType },
      tool,
    )
    navigate(TOOL_PATH[tool])
  }

  // Mais recentes primeiro
  const ordered = [...assets].reverse()

  return (
    <div className="d-flex flex-column gap-2 p-2">
      <p className="small text-secondary mb-0">Assets da sessão</p>

      {ordered.length === 0 ? (
        <p className="small text-secondary mb-0">
          Nada por aqui ainda. Uploads, frames enviados e crops gerados aparecem nesta lista.
        </p>
      ) : (
        <div className="d-flex flex-column gap-2" role="list" aria-label="Assets da sessão">
          {ordered.map((asset) => (
            <AssetItem key={asset.id} asset={asset} onOpen={handleOpen} onRemove={removeAsset} />
          ))}
        </div>
      )}
    </div>
  )
}
