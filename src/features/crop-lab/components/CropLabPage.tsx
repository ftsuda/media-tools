import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { EmptyDropZone } from '../../../shared/components/EmptyDropZone'
import { WorkspacePanels } from '../../../shared/components/WorkspacePanels'
import { ZoomControls } from '../../../shared/components/ZoomControls'
import { useMediaLoader } from '../../../shared/hooks/useMediaLoader'
import { useZoom } from '../../../shared/hooks/useZoom'
import { useMediaStore } from '../../../shared/stores/mediaStore'
import { useAssetStore } from '../../../shared/stores/assetStore'
import { useCropStore } from '../store/cropStore'
import { useStoryboardStore } from '../store/storyboardStore'
import { useCropCanvas } from '../hooks/useCropCanvas'
import { useCropSelection } from '../hooks/useCropSelection'
import { useResizeHandles } from '../hooks/useResizeHandles'
import { useTouchCrop } from '../hooks/useTouchCrop'
import { useCropNudge } from '../hooks/useCropNudge'
import { useCropUndo } from '../hooks/useCropUndo'
import { CropCanvas } from './CropCanvas'
import { AdjustControls } from './AdjustControls'
import { OutputSizeControls } from './OutputSizeControls'
import { ScalePresets } from './ScalePresets'
import { VerticalPresets } from './VerticalPresets'
import { StoryboardPanel } from './StoryboardPanel'
import { saveCrop, renderCrop } from '../utils/saveCrop'
import { buildFilter } from '../utils/buildFilter'
import { sendMediaToTool } from '../../../shared/utils/sendMediaToTool'

export function CropLabPage() {
  const [file, setFile] = useState<File | null>(() => {
    const { file: f, sourceTool } = useMediaStore.getState()
    return sourceTool === 'crop' ? f : null
  })
  const navigate = useNavigate()
  const { zoom, zoomIn, zoomOut, resetZoom, min: zoomMin, max: zoomMax } = useZoom()
  const naturalSizeRef = useRef({ width: 0, height: 0 })

  const info = useMediaLoader(file)
  const setMedia = useMediaStore((s) => s.setMedia)
  const setSourceTool = useMediaStore((s) => s.setSourceTool)
  const clearMedia = useMediaStore((s) => s.clear)
  const clearCrop = useCropStore((s) => s.clear)
  const selection = useCropStore((s) => s.selection)
  const outputSize = useCropStore((s) => s.outputSize)
  const adjustments = useCropStore((s) => s.adjustments)

  const { canvasRef, displayWidth, displayHeight, dispRatio } = useCropCanvas(info)

  useCropSelection(canvasRef, displayWidth)
  useResizeHandles(canvasRef, displayWidth)
  useTouchCrop(canvasRef, displayWidth)
  useCropNudge(displayWidth, displayHeight)
  useCropUndo()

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
    resetZoom()
  }, [info, resetZoom])

  function handleFile(f: File) {
    clearCrop()
    clearMedia()
    setFile(f)
    resetZoom()
    useAssetStore.getState().addAsset({
      name: f.name,
      blob: f,
      mediaType: f.type.startsWith('video/') ? 'video' : 'image',
      origin: 'upload',
    })
  }

  function handleReset() {
    clearCrop()
    clearMedia()
    setFile(null)
    resetZoom()
  }

  function getEffectiveOutput(sel: NonNullable<typeof selection>) {
    const nat = naturalSizeRef.current
    const effectiveNw = nat.width > 0 ? nat.width : Math.round(displayWidth / dispRatio)
    const effectiveNh = nat.height > 0 ? nat.height : Math.round(displayHeight / dispRatio)
    const effectiveSize = outputSize ?? {
      width: Math.round(sel.width * effectiveNw),
      height: Math.round(sel.height * effectiveNh),
    }
    return { effectiveNw, effectiveNh, effectiveSize }
  }

  async function handleDownload() {
    if (!info || !selection) return
    const { effectiveNw, effectiveNh, effectiveSize } = getEffectiveOutput(selection)
    await saveCrop(
      info.url, selection, effectiveNw, effectiveNh, effectiveSize,
      file?.name ?? 'image.jpg', buildFilter(adjustments),
    )
  }

  async function handleSendToTextArt() {
    if (!info || !selection) return
    const { effectiveNw, effectiveNh, effectiveSize } = getEffectiveOutput(selection)
    const result = await renderCrop(
      info.url, selection, effectiveNw, effectiveNh, effectiveSize,
      file?.name ?? 'image.jpg', buildFilter(adjustments),
    )
    if (!result) return
    await sendMediaToTool(
      { blob: result.blob, name: result.filename, mediaType: 'image', origin: 'crop' },
      'textart',
    )
    navigate('/textart')
  }

  async function handleAddToStoryboard() {
    if (!info || !selection) return
    const { effectiveNw, effectiveNh, effectiveSize } = getEffectiveOutput(selection)
    const result = await renderCrop(
      info.url, selection, effectiveNw, effectiveNh, effectiveSize,
      file?.name ?? 'image.jpg', buildFilter(adjustments),
    )
    if (!result) return
    useStoryboardStore.getState().addItem({
      blob: result.blob,
      name: result.filename,
      width: effectiveSize.width,
      height: effectiveSize.height,
    })
  }

  if (!info) {
    return (
      <EmptyDropZone
        accept="image/*"
        icon="fa-image"
        message="Arraste uma imagem ou clique para selecionar"
        onFile={handleFile}
      />
    )
  }

  const nw = naturalSizeRef.current.width
  const nh = naturalSizeRef.current.height

  return (
    <WorkspacePanels
      sideLabel="Controles do CropLab"
      center={
        /* Canvas area — scrollable when zoomed */
        <div className="flex-grow-1 overflow-auto" style={{ minHeight: 0 }}>
          <CropCanvas
            canvasRef={canvasRef}
            width={displayWidth}
            height={displayHeight}
            zoom={zoom}
          />
        </div>
      }
      side={
        <>
          <div>
            <p className="small text-secondary mb-2">Ações</p>
            <div className="d-flex align-items-center gap-2 flex-wrap">
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                onClick={handleReset}
                aria-label="Trocar imagem"
              >
                Trocar imagem
              </button>

              {selection && displayWidth > 0 && (
                <>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={handleDownload}
                    aria-label="Baixar crop"
                  >
                    <i className="fa-solid fa-download" aria-hidden="true" />
                    {' '}Baixar crop
                  </button>

                  <button
                    type="button"
                    className="btn btn-sm btn-outline-primary"
                    onClick={handleSendToTextArt}
                    aria-label="Enviar crop para TextArt"
                  >
                    <i className="fa-solid fa-font" aria-hidden="true" />
                    {' '}Enviar para TextArt
                  </button>

                  <button
                    type="button"
                    className="btn btn-sm btn-outline-primary"
                    onClick={handleAddToStoryboard}
                    aria-label="Adicionar crop ao storyboard"
                    title="Adiciona este recorte à galeria do storyboard"
                  >
                    <i className="fa-solid fa-table-cells" aria-hidden="true" />
                    {' '}Adicionar ao storyboard
                  </button>
                </>
              )}
            </div>
          </div>

          <div>
            <p className="small text-secondary mb-2">Zoom</p>
            <ZoomControls
              zoom={zoom}
              onZoomIn={zoomIn}
              onZoomOut={zoomOut}
              onZoomReset={resetZoom}
              min={zoomMin}
              max={zoomMax}
            />
          </div>

          {/* Image adjustments — apply to preview and download */}
          <div>
            <p className="small text-secondary mb-2">Ajustes de imagem</p>
            <AdjustControls />
          </div>

          {/* Crop controls */}
          {selection && (
            <div>
              <p className="small text-secondary mb-2">Recorte e saída</p>
              <div className="d-flex flex-column gap-2">
                <div className="d-flex align-items-center gap-2 flex-wrap">
                  <VerticalPresets selection={selection} dispRatio={dispRatio} />
                </div>
                <div className="d-flex align-items-center gap-2 flex-wrap">
                  <OutputSizeControls selection={selection} naturalWidth={nw} naturalHeight={nh} />
                  <ScalePresets selection={selection} naturalWidth={nw} naturalHeight={nh} />
                </div>
              </div>
            </div>
          )}

          <StoryboardPanel />
        </>
      }
    />
  )
}
