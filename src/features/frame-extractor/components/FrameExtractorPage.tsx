import { useState, useRef, useEffect } from 'react'
import { FileDropZone } from '../../../shared/components/FileDropZone'
import { VideoPlayer } from '../../../shared/components/VideoPlayer'
import { ZoomControls } from '../../../shared/components/ZoomControls'
import { ResolutionPicker, type ResolutionPreset } from '../../../shared/components/ResolutionPicker'
import { useMediaLoader } from '../../../shared/hooks/useMediaLoader'
import { useMediaStore } from '../../../shared/stores/mediaStore'
import { useFrameExtractorStore } from '../store/frameExtractorStore'
import { useManualCapture } from '../hooks/useManualCapture'
import { useAutoExtraction } from '../hooks/useAutoExtraction'
import { ExtractionControls } from './ExtractionControls'
import { FrameGrid } from './FrameGrid'
import { downloadFrame } from '../utils/downloadFrame'

const ZOOM_MIN = 0.25
const ZOOM_MAX = 4
const ZOOM_STEP = 0.25

export function FrameExtractorPage() {
  const [file, setFile] = useState<File | null>(() => {
    const { file: f, sourceTool } = useMediaStore.getState()
    return sourceTool === 'frames' ? f : null
  })
  const videoRef = useRef<HTMLVideoElement>(null)
  const [resolution, setResolution] = useState<ResolutionPreset>('original')
  const [zoom, setZoom] = useState(1)

  const info = useMediaLoader(file)
  const setMedia = useMediaStore((s) => s.setMedia)
  const setSourceTool = useMediaStore((s) => s.setSourceTool)
  const clearMedia = useMediaStore((s) => s.clear)
  const clearFrames = useFrameExtractorStore((s) => s.clearFrames)
  const selectedFrameId = useFrameExtractorStore((s) => s.selectedFrameId)
  const frames = useFrameExtractorStore((s) => s.frames)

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
    setZoom(1)
  }, [info])

  function handleFile(f: File) {
    clearFrames()
    clearMedia()
    setFile(f)
    setZoom(1)
  }

  function handleReset() {
    clearFrames()
    clearMedia()
    setFile(null)
    setZoom(1)
  }

  function handleDownload() {
    if (!selectedFrame) return
    downloadFrame(selectedFrame, resolution)
  }

  if (!info) {
    return (
      <div className="h-100 d-flex align-items-center justify-content-center p-3">
        <div style={{ width: '100%', maxWidth: 600 }}>
          <FileDropZone accept="video/*" onFile={handleFile}>
            <div className="d-flex flex-column align-items-center justify-content-center gap-3 py-5 border border-2 border-dashed rounded text-secondary">
              <i className="fa-solid fa-film fa-3x" aria-hidden="true" />
              <p className="mb-0">Arraste um vídeo ou clique para selecionar</p>
            </div>
          </FileDropZone>
        </div>
      </div>
    )
  }

  return (
    <div className="h-100 d-flex flex-column px-3 py-2" style={{ gap: 8 }}>
      {/* Video player — constrained height so it doesn't fill the entire screen */}
      <div className="flex-shrink-0">
        <VideoPlayer url={info.url} videoRef={videoRef} videoMaxHeight="38vh" />
      </div>

      {/* Capture + reset controls */}
      <div className="d-flex align-items-center gap-2 flex-wrap flex-shrink-0">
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

      {/* Extraction controls */}
      <div className="flex-shrink-0">
        <ExtractionControls videoRef={videoRef} />
      </div>

      {/* Resolution + download + zoom */}
      <div className="d-flex align-items-center gap-2 flex-wrap flex-shrink-0">
        <ResolutionPicker value={resolution} onChange={setResolution} />

        {selectedFrame && (
          <button
            type="button"
            className="btn btn-sm btn-outline-primary"
            onClick={handleDownload}
            aria-label="Baixar frame selecionado"
          >
            <i className="fa-solid fa-download" aria-hidden="true" />
            {' '}Baixar frame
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

      {/* Frame grid — scrollable, fills remaining space */}
      <div className="flex-grow-1 overflow-auto" style={{ minHeight: 0 }}>
        <FrameGrid
          isExtracting={isExtracting}
          extractionCount={progress}
          thumbnailScale={zoom}
        />
      </div>
    </div>
  )
}
