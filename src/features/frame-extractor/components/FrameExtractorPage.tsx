import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { FileDropZone } from '../../../shared/components/FileDropZone'
import { EmptyDropZone } from '../../../shared/components/EmptyDropZone'
import { WorkspacePanels } from '../../../shared/components/WorkspacePanels'
import { VideoPlayerProvider } from '../../../shared/player/VideoPlayerProvider'
import { VideoWorkbench } from '../../../shared/player/VideoWorkbench'
import { useVideoController } from '../../../shared/player/useVideoController'
import { ZoomControls } from '../../../shared/components/ZoomControls'
import { ResolutionPicker, type ResolutionPreset } from '../../../shared/components/ResolutionPicker'
import { useMediaLoader } from '../../../shared/hooks/useMediaLoader'
import { useZoom } from '../../../shared/hooks/useZoom'
import { useMediaStore } from '../../../shared/stores/mediaStore'
import { useAssetStore } from '../../../shared/stores/assetStore'
import { useFrameExtractorStore } from '../store/frameExtractorStore'
import { useManualCapture } from '../hooks/useManualCapture'
import { useAutoExtraction } from '../hooks/useAutoExtraction'
import { ExtractionControls } from './ExtractionControls'
import { ClipSection } from './ClipSection'
import { FrameGrid } from './FrameGrid'
import { downloadFrame } from '../utils/downloadFrame'
import { downloadFramesZip } from '../utils/downloadFramesZip'
import { sendMediaToTool } from '../../../shared/utils/sendMediaToTool'
import { dataUrlToBlob } from '../../../shared/utils/dataUrlToBlob'
import { formatTime } from '../../../shared/utils/formatTime'

export function FrameExtractorPage() {
  const [file, setFile] = useState<File | null>(() => {
    const { file: f, sourceTool } = useMediaStore.getState()
    return sourceTool === 'frames' ? f : null
  })
  const navigate = useNavigate()
  const [resolution, setResolution] = useState<ResolutionPreset>('original')
  const { zoom, zoomIn, zoomOut, resetZoom, min: zoomMin, max: zoomMax } = useZoom()

  const info = useMediaLoader(file)
  // T141 — um dono só do elemento de vídeo (DT-018). Captura, extração
  // automática e exportação passam a ler daqui em vez de anexar listeners.
  const controller = useVideoController({ url: info?.url ?? null })
  const videoRef = controller.videoRef
  const setMedia = useMediaStore((s) => s.setMedia)
  const setSourceTool = useMediaStore((s) => s.setSourceTool)
  const clearMedia = useMediaStore((s) => s.clear)
  const clearFrames = useFrameExtractorStore((s) => s.clearFrames)
  const clearSegments = useFrameExtractorStore((s) => s.clearSegments)
  const selectedFrameId = useFrameExtractorStore((s) => s.selectedFrameId)
  const frames = useFrameExtractorStore((s) => s.frames)
  const checkedIds = useFrameExtractorStore((s) => s.checkedIds)

  const { captureManual } = useManualCapture(videoRef)
  const { isExtracting, progress } = useAutoExtraction(videoRef)

  const selectedFrame = frames.find((f) => f.id === selectedFrameId) ?? null

  useEffect(() => {
    if (info && file) {
      setMedia(file, info.url, 'video')
      setSourceTool('frames')
    }
  }, [info, file, setMedia, setSourceTool])

  // Reset zoom on new video
  useEffect(() => {
    resetZoom()
  }, [info, resetZoom])

  function handleFile(f: File) {
    clearFrames()
    clearSegments()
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
    clearFrames()
    clearSegments()
    clearMedia()
    setFile(null)
    resetZoom()
  }

  function handleDownload() {
    if (!selectedFrame) return
    downloadFrame(selectedFrame, resolution)
  }

  function handleDownloadZip() {
    const targets = checkedIds.length > 0
      ? frames.filter((f) => checkedIds.includes(f.id))
      : frames
    downloadFramesZip(targets)
  }

  async function handleSendTo(tool: 'crop' | 'textart') {
    if (!selectedFrame) return
    const blob = dataUrlToBlob(selectedFrame.dataUrl)
    const timestamp = formatTime(selectedFrame.time).replace(/[:.]/g, '-')
    const ext = blob.type === 'image/png' ? 'png' : 'jpg'
    await sendMediaToTool(
      { blob, name: `frame-${timestamp}.${ext}`, mediaType: 'image', origin: 'frame' },
      tool,
    )
    navigate(tool === 'crop' ? '/crop' : '/textart')
  }

  if (!info && frames.length === 0) {
    return (
      <EmptyDropZone
        accept="video/*"
        icon="fa-film"
        message="Arraste um vídeo ou clique para selecionar"
        onFile={handleFile}
      />
    )
  }

  return (
    <VideoPlayerProvider controller={controller}>
    <WorkspacePanels
      sideLabel="Controles do Frame Extractor"
      center={
        <>
          {info ? (
            /* Player, barra única, editor de trechos e exportação. O painel de
               exportação desceu do lado direito para cá, logo abaixo dos
               trechos que ele exporta; o vídeo cedeu altura para os dois
               caberem sem espremer a grade de quadros. */
            <div className="flex-shrink-0">
              <VideoWorkbench
                segmentsStore={useFrameExtractorStore}
                videoMaxHeight="35vh"
                footer={<ClipSection baseName={(file?.name ?? 'video').replace(/\.[^.]+$/, '')} />}
              />
            </div>
          ) : (
            /* No video loaded, but captured frames remain available below */
            <div className="flex-shrink-0">
              <FileDropZone accept="video/*" onFile={handleFile}>
                <div className="d-flex align-items-center gap-2 p-2 border border-2 border-dashed rounded text-secondary">
                  <i className="fa-solid fa-film" aria-hidden="true" />
                  <span className="small">
                    Os frames capturados continuam disponíveis abaixo. Arraste um novo vídeo ou
                    clique para selecionar (isso limpa os frames atuais).
                  </span>
                </div>
              </FileDropZone>
            </div>
          )}

          {/* A grade ocupa a sobra, mas nunca some: com o painel de exportação
              agora acima dela, `minHeight: 0` a espremia a zero em janela curta
              — e, sem altura, não havia o que rolar. Com um piso, ela
              transborda e quem rola é a coluna. */}
          <div className="flex-grow-1 overflow-auto mt-2" style={{ minHeight: 220 }}>
            <FrameGrid
              isExtracting={isExtracting}
              extractionCount={progress}
              thumbnailScale={zoom}
            />
          </div>
        </>
      }
      side={
        <>
          {info && (
            <div>
              <p className="small text-secondary mb-2">Captura</p>
              <div className="d-flex align-items-center gap-2 flex-wrap">
                <button
                  type="button"
                  className="btn btn-sm btn-success"
                  onClick={captureManual}
                  aria-label="Capturar frame"
                >
                  <i className="fa-solid fa-camera" aria-hidden="true" />
                  {' '}Capturar frame
                </button>

                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary"
                  onClick={handleReset}
                  aria-label="Trocar vídeo"
                >
                  Trocar vídeo
                </button>

              </div>
            </div>
          )}

          {info && (
            <div>
              <p className="small text-secondary mb-2">Extração automática</p>
              <ExtractionControls videoRef={videoRef} />
            </div>
          )}

          <div>
            <p className="small text-secondary mb-2">Saída dos frames</p>
            <div className="d-flex align-items-center gap-2 flex-wrap">
              <ResolutionPicker value={resolution} onChange={setResolution} />

              {selectedFrame && (
                <>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-primary"
                    onClick={handleDownload}
                    aria-label="Baixar frame selecionado"
                  >
                    <i className="fa-solid fa-download" aria-hidden="true" />
                    {' '}Baixar frame
                  </button>

                  <button
                    type="button"
                    className="btn btn-sm btn-outline-primary"
                    onClick={() => handleSendTo('crop')}
                    aria-label="Enviar frame para CropLab"
                  >
                    <i className="fa-solid fa-crop-simple" aria-hidden="true" />
                    {' '}Enviar para CropLab
                  </button>

                  <button
                    type="button"
                    className="btn btn-sm btn-outline-primary"
                    onClick={() => handleSendTo('textart')}
                    aria-label="Enviar frame para TextArt"
                  >
                    <i className="fa-solid fa-font" aria-hidden="true" />
                    {' '}Enviar para TextArt
                  </button>
                </>
              )}

              {frames.length > 1 && (
                <button
                  type="button"
                  className="btn btn-sm btn-outline-primary"
                  onClick={handleDownloadZip}
                  aria-label="Baixar frames em ZIP"
                  title={checkedIds.length > 0
                    ? `Baixa os ${checkedIds.length} frames marcados`
                    : 'Baixa todos os frames (marque frames para baixar só alguns)'}
                >
                  <i className="fa-solid fa-file-zipper" aria-hidden="true" />
                  {' '}Baixar ZIP ({checkedIds.length > 0 ? checkedIds.length : 'todos'})
                </button>
              )}
            </div>
          </div>

          <div>
            <p className="small text-secondary mb-2">Zoom das miniaturas</p>
            <ZoomControls
              zoom={zoom}
              onZoomIn={zoomIn}
              onZoomOut={zoomOut}
              onZoomReset={resetZoom}
              min={zoomMin}
              max={zoomMax}
            />
          </div>
        </>
      }
    />
    </VideoPlayerProvider>
  )
}
