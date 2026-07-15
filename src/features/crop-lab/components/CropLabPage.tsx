import { useState, useEffect, useRef } from 'react'
import { FileDropZone } from '../../../shared/components/FileDropZone'
import { ZoomControls } from '../../../shared/components/ZoomControls'
import { useMediaLoader } from '../../../shared/hooks/useMediaLoader'
import { useMediaStore } from '../../../shared/stores/mediaStore'
import { useCropStore } from '../store/cropStore'
import { useCropCanvas } from '../hooks/useCropCanvas'
import { useCropSelection } from '../hooks/useCropSelection'
import { useResizeHandles } from '../hooks/useResizeHandles'
import { useTouchCrop } from '../hooks/useTouchCrop'
import { CropCanvas } from './CropCanvas'
import { OutputSizeControls } from './OutputSizeControls'
import { ScalePresets } from './ScalePresets'
import { VerticalPresets } from './VerticalPresets'
import { saveCrop } from '../utils/saveCrop'

const ZOOM_MIN = 0.25
const ZOOM_MAX = 4
const ZOOM_STEP = 0.25

export function CropLabPage() {
  const [file, setFile] = useState<File | null>(() => {
    const { file: f, sourceTool } = useMediaStore.getState()
    return sourceTool === 'crop' ? f : null
  })
  const [zoom, setZoom] = useState(1)
  const naturalSizeRef = useRef({ width: 0, height: 0 })

  const info = useMediaLoader(file)
  const setMedia = useMediaStore((s) => s.setMedia)
  const setSourceTool = useMediaStore((s) => s.setSourceTool)
  const clearMedia = useMediaStore((s) => s.clear)
  const clearCrop = useCropStore((s) => s.clear)
  const selection = useCropStore((s) => s.selection)
  const outputSize = useCropStore((s) => s.outputSize)

  const { canvasRef, displayWidth, displayHeight, dispRatio } = useCropCanvas(info)

  useCropSelection(canvasRef, displayWidth)
  useResizeHandles(canvasRef, displayWidth)
  useTouchCrop(canvasRef, displayWidth)

  useEffect(() => {
    if (info && file) {
      setMedia(file, info.url, 'image')
      setSourceTool('crop')
    }
  }, [info, file, setMedia, setSourceTool])

  useEffect(() => {
    if (!info) return
    const img = new Image()
    img.onload = () => {
      naturalSizeRef.current = { width: img.naturalWidth, height: img.naturalHeight }
    }
    img.src = info.url
  }, [info])

  // Reset zoom when image changes
  useEffect(() => {
    setZoom(1)
  }, [info])

  function handleFile(f: File) {
    clearCrop()
    clearMedia()
    setFile(f)
    setZoom(1)
  }

  function handleReset() {
    clearCrop()
    clearMedia()
    setFile(null)
    setZoom(1)
  }

  async function handleDownload() {
    if (!info || !selection) return
    const nat = naturalSizeRef.current
    const effectiveNw = nat.width > 0 ? nat.width : Math.round(displayWidth / dispRatio)
    const effectiveNh = nat.height > 0 ? nat.height : Math.round(displayHeight / dispRatio)
    const effectiveSize = outputSize ?? {
      width: Math.round(selection.width * effectiveNw),
      height: Math.round(selection.height * effectiveNh),
    }
    await saveCrop(info.url, selection, effectiveNw, effectiveNh, effectiveSize, file?.name ?? 'image.jpg')
  }

  if (!info) {
    return (
      <div className="h-100 d-flex align-items-center justify-content-center p-3">
        <div style={{ width: '100%', maxWidth: 600 }}>
          <FileDropZone accept="image/*" onFile={handleFile}>
            <div className="d-flex flex-column align-items-center justify-content-center gap-3 py-5 border border-2 border-dashed rounded text-secondary">
              <i className="fa-solid fa-image fa-3x" aria-hidden="true" />
              <p className="mb-0">Arraste uma imagem ou clique para selecionar</p>
            </div>
          </FileDropZone>
        </div>
      </div>
    )
  }

  const nw = naturalSizeRef.current.width
  const nh = naturalSizeRef.current.height

  return (
    <div className="h-100 d-flex flex-column px-3 py-2" style={{ gap: 8 }}>
      {/* Toolbar */}
      <div className="d-flex align-items-center gap-2 flex-wrap flex-shrink-0">
        <button
          type="button"
          className="btn btn-sm btn-outline-secondary"
          onClick={handleReset}
          aria-label="Trocar imagem"
        >
          Trocar imagem
        </button>

        {selection && displayWidth > 0 && (
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={handleDownload}
            aria-label="Baixar crop"
          >
            <i className="fa-solid fa-download" aria-hidden="true" />
            {' '}Baixar crop
          </button>
        )}

        <div className="ms-auto">
          <ZoomControls
            zoom={zoom}
            onZoomIn={() => setZoom(z => Math.min(z + ZOOM_STEP, ZOOM_MAX))}
            onZoomOut={() => setZoom(z => Math.max(z - ZOOM_STEP, ZOOM_MIN))}
            onZoomReset={() => setZoom(1)}
            min={ZOOM_MIN}
            max={ZOOM_MAX}
          />
        </div>
      </div>

      {/* Canvas area — scrollable when zoomed */}
      <div className="flex-grow-1 overflow-auto" style={{ minHeight: 0 }}>
        <CropCanvas
          canvasRef={canvasRef}
          width={displayWidth}
          height={displayHeight}
          zoom={zoom}
        />
      </div>

      {/* Crop controls */}
      {selection && (
        <div className="d-flex flex-column gap-2 flex-shrink-0">
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <VerticalPresets selection={selection} dispRatio={dispRatio} />
          </div>
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <OutputSizeControls selection={selection} naturalWidth={nw} naturalHeight={nh} />
            <ScalePresets selection={selection} naturalWidth={nw} naturalHeight={nh} />
          </div>
        </div>
      )}
    </div>
  )
}
