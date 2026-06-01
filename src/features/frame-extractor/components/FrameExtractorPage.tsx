import { useState, useRef, useEffect } from 'react'
import { FileDropZone } from '../../../shared/components/FileDropZone'
import { VideoPlayer } from '../../../shared/components/VideoPlayer'
import { ResolutionPicker, type ResolutionPreset } from '../../../shared/components/ResolutionPicker'
import { useMediaLoader } from '../../../shared/hooks/useMediaLoader'
import { useMediaStore } from '../../../shared/stores/mediaStore'
import { useFrameExtractorStore } from '../store/frameExtractorStore'
import { useManualCapture } from '../hooks/useManualCapture'
import { useAutoExtraction } from '../hooks/useAutoExtraction'
import { ExtractionControls } from './ExtractionControls'
import { FrameGrid } from './FrameGrid'
import { downloadFrame } from '../utils/downloadFrame'

export function FrameExtractorPage() {
  const [file, setFile] = useState<File | null>(() => {
    const { file: f, sourceTool } = useMediaStore.getState()
    return sourceTool === 'frames' ? f : null
  })
  const videoRef = useRef<HTMLVideoElement>(null)
  const [resolution, setResolution] = useState<ResolutionPreset>('original')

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

  function handleFile(f: File) {
    clearFrames()
    clearMedia()
    setFile(f)
  }

  function handleReset() {
    clearFrames()
    clearMedia()
    setFile(null)
  }

  function handleDownload() {
    if (!selectedFrame) return
    downloadFrame(selectedFrame, resolution)
  }

  if (!info) {
    return (
      <div className="container-fluid py-4">
        <FileDropZone accept="video/*" onFile={handleFile}>
          <div className="d-flex flex-column align-items-center justify-content-center gap-3 py-5 border border-2 border-dashed rounded text-secondary">
            <i className="fa-solid fa-film fa-3x" aria-hidden="true" />
            <p className="mb-0">Arraste um vídeo ou clique para selecionar</p>
          </div>
        </FileDropZone>
      </div>
    )
  }

  return (
    <div className="container-fluid py-3 d-flex flex-column gap-3">
      <VideoPlayer url={info.url} videoRef={videoRef} />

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

      <ExtractionControls videoRef={videoRef} />

      <div className="d-flex align-items-center gap-2 flex-wrap">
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
      </div>

      <FrameGrid isExtracting={isExtracting} extractionCount={progress} />
    </div>
  )
}
