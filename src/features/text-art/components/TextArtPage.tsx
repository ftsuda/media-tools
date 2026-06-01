import { useState, useEffect, useRef } from 'react'
import { FileDropZone } from '../../../shared/components/FileDropZone'
import { VideoPlayer } from '../../../shared/components/VideoPlayer'
import { useMediaLoader } from '../../../shared/hooks/useMediaLoader'
import { useMediaStore } from '../../../shared/stores/mediaStore'
import { useTextArtStore } from '../store/textArtStore'
import { useCanvasRenderer } from '../hooks/useCanvasRenderer'
import { useCanvasInteraction } from '../hooks/useCanvasInteraction'
import { useAutoSave } from '../hooks/useAutoSave'
import { useRestoreTextArt } from '../hooks/useRestoreTextArt'
import { useSegments } from '../hooks/useSegments'
import type { SnapGuide } from '../hooks/useSnapGuides'
import type { OverlayBoundsMap } from '../hooks/useCanvasRenderer'
import { RecordingControls } from './RecordingControls'
import { SegmentEditor } from './SegmentEditor'
import { SeekBarWithSegments } from './SeekBarWithSegments'
import { OverlayList } from './OverlayList'
import { TextOverlayForm } from './TextOverlayForm'
import { ImageOverlayForm } from './ImageOverlayForm'
import { EmojiOverlayForm } from './EmojiOverlayForm'
import { EmojiPicker } from './EmojiPicker'
import { saveFrame } from '../utils/saveFrame'
import type { TextOverlay, ImageOverlay, EmojiOverlay } from '../../../types'

export function TextArtPage() {
  const [file, setFile] = useState<File | null>(() => {
    const { file: f, sourceTool } = useMediaStore.getState()
    return sourceTool === 'textart' ? f : null
  })
  const [format, setFormat] = useState<'png' | 'jpeg'>('png')
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const imageInputRef = useRef<HTMLInputElement>(null)

  const info = useMediaLoader(file)
  const setMedia = useMediaStore((s) => s.setMedia)
  const setSourceTool = useMediaStore((s) => s.setSourceTool)
  const clearMedia = useMediaStore((s) => s.clear)

  const addOverlay = useTextArtStore((s) => s.addOverlay)
  const overlays = useTextArtStore((s) => s.overlays)
  const selectedOverlayId = useTextArtStore((s) => s.selectedOverlayId)
  const clearAll = useTextArtStore((s) => s.clearAll)
  const blurredBgMode = useTextArtStore((s) => s.blurredBgMode)
  const setBlurredBgMode = useTextArtStore((s) => s.setBlurredBgMode)

  const selectedOverlay = overlays.find((o) => o.id === selectedOverlayId) ?? null

  const videoRef = useRef<HTMLVideoElement>(null)
  const guidesRef = useRef<SnapGuide[]>([])
  const boundsRef = useRef<OverlayBoundsMap>(new Map())
  const { canvasRef } = useCanvasRenderer(info, videoRef, guidesRef, boundsRef)
  useCanvasInteraction(canvasRef, guidesRef, boundsRef)
  useAutoSave()
  const { restore } = useRestoreTextArt()
  const { segments } = useSegments()
  const [videoCurrentTime, setVideoCurrentTime] = useState(0)
  const [videoDuration, setVideoDuration] = useState(0)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    const onTimeUpdate = () => setVideoCurrentTime(video.currentTime)
    const onDurationChange = () => setVideoDuration(video.duration || 0)
    video.addEventListener('timeupdate', onTimeUpdate)
    video.addEventListener('durationchange', onDurationChange)
    return () => {
      video.removeEventListener('timeupdate', onTimeUpdate)
      video.removeEventListener('durationchange', onDurationChange)
    }
  }, [info])

  useEffect(() => {
    restore()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (info && file) {
      setMedia(file, info.url, info.type)
      setSourceTool('textart')
    }
  }, [info, file, setMedia, setSourceTool])

  function handleFile(f: File) {
    clearAll()
    clearMedia()
    setFile(f)
    setShowEmojiPicker(false)
  }

  function handleReset() {
    clearAll()
    clearMedia()
    setFile(null)
    setShowEmojiPicker(false)
  }

  async function handleSave() {
    const prevSelection = useTextArtStore.getState().selectedOverlayId
    useTextArtStore.getState().selectOverlay(null)
    // Wait 2 RAF cycles so the canvas is redrawn without the selection box
    await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))
    await saveFrame(canvasRef, file?.name ?? 'frame', format)
    useTextArtStore.getState().selectOverlay(prevSelection)
  }

  function handleAddText() {
    const canvas = canvasRef.current
    const cx = canvas ? canvas.width / 2 : 100
    const cy = canvas ? canvas.height / 2 : 100
    addOverlay({
      type: 'text',
      content: 'Texto',
      x: cx,
      y: cy,
      rotation: 0,
      opacity: 1,
      fontSize: 48,
      fontFamily: 'Arial',
      color: '#ffffff',
      bold: false,
      italic: false,
    })
    setShowEmojiPicker(false)
  }

  function handleSelectEmoji(emoji: string) {
    const canvas = canvasRef.current
    const cx = canvas ? canvas.width / 2 : 100
    const cy = canvas ? canvas.height / 2 : 100
    addOverlay({
      type: 'emoji',
      emoji,
      x: cx,
      y: cy,
      rotation: 0,
      opacity: 1,
      fontSize: 64,
    })
    setShowEmojiPicker(false)
  }

  function handleImageFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    if (!f) return
    const reader = new FileReader()
    reader.onload = () => {
      const src = reader.result as string
      const canvas = canvasRef.current
      const cx = canvas ? canvas.width / 2 : 100
      const cy = canvas ? canvas.height / 2 : 100
      addOverlay({ type: 'image', src, x: cx, y: cy, rotation: 0, opacity: 1, scale: 0.5 })
    }
    reader.readAsDataURL(f)
    e.target.value = ''
  }

  if (!info) {
    return (
      <div className="container-fluid py-4">
        <FileDropZone accept="image/*,video/*" onFile={handleFile}>
          <div className="d-flex flex-column align-items-center justify-content-center gap-3 py-5 border border-2 border-dashed rounded text-secondary">
            <i className="fa-solid fa-photo-film fa-3x" aria-hidden="true" />
            <p className="mb-0">Arraste uma imagem ou vídeo ou clique para selecionar</p>
          </div>
        </FileDropZone>
      </div>
    )
  }

  return (
    <div className="container-fluid py-3 d-flex flex-column gap-3">
      {/* Toolbar */}
      <div className="d-flex align-items-center gap-2 flex-wrap">
        <button
          type="button"
          className="btn btn-sm btn-outline-secondary"
          onClick={handleReset}
          aria-label="Trocar mídia"
        >
          Trocar mídia
        </button>

        <select
          className="form-select form-select-sm"
          style={{ width: 'auto' }}
          value={format}
          onChange={(e) => setFormat(e.target.value as 'png' | 'jpeg')}
          aria-label="Formato de saída"
        >
          <option value="png">PNG</option>
          <option value="jpeg">JPEG</option>
        </select>

        {info.type === 'video' && (
          <button
            type="button"
            className={`btn btn-sm ${blurredBgMode ? 'btn-warning' : 'btn-outline-secondary'}`}
            onClick={() => setBlurredBgMode(!blurredBgMode)}
            aria-label="Fundo vertical 9:16"
            aria-pressed={blurredBgMode}
            title="Centraliza o vídeo em canvas 9:16 vertical com fundo borrado"
          >
            <i className="fa-solid fa-mobile-screen me-1" aria-hidden="true" />
            Fundo 9:16
          </button>
        )}

        <button
          type="button"
          className="btn btn-sm btn-primary"
          onClick={handleSave}
          aria-label="Salvar frame"
        >
          <i className="fa-solid fa-download" aria-hidden="true" />
          {' '}Salvar frame
        </button>
      </div>

      {/* Main layout */}
      <div className="row g-3">
        {/* Canvas + player */}
        <div className="col-12 col-xl-8 d-flex flex-column gap-2">
          <canvas
            ref={canvasRef}
            className="d-block border rounded"
            style={{ maxWidth: '100%', cursor: 'crosshair' }}
            tabIndex={0}
            aria-label="Canvas de edição"
          />
          {info.type === 'video' && (
            <VideoPlayer url={info.url} videoRef={videoRef} hideVideo />
          )}
          {info.type === 'video' && (
            <div className="border rounded p-2 d-flex flex-column gap-3">
              <div>
                <p className="small text-secondary mb-2">Trechos para gravação</p>
                <SeekBarWithSegments
                  duration={videoDuration}
                  currentTime={videoCurrentTime}
                  segments={segments}
                  onSeek={(t) => {
                    if (videoRef.current) videoRef.current.currentTime = t
                  }}
                />
                <div className="mt-2">
                  <SegmentEditor currentTime={videoCurrentTime} />
                </div>
              </div>
              <div>
                <p className="small text-secondary mb-2">Gravação</p>
                <RecordingControls canvasRef={canvasRef} videoRef={videoRef} />
              </div>
            </div>
          )}
        </div>

        {/* Overlay sidebar */}
        <div className="col-12 col-xl-4 d-flex flex-column gap-3">
          {/* Add overlay buttons */}
          <div>
            <p className="small text-secondary mb-2">Adicionar overlay</p>
            <div className="d-flex gap-2 flex-wrap">
              <button
                type="button"
                className="btn btn-sm btn-outline-primary"
                onClick={handleAddText}
                aria-label="Adicionar texto"
              >
                <i className="fa-solid fa-font me-1" aria-hidden="true" />
                Texto
              </button>
              <button
                type="button"
                className={`btn btn-sm ${showEmojiPicker ? 'btn-primary' : 'btn-outline-primary'}`}
                onClick={() => setShowEmojiPicker((v) => !v)}
                aria-label="Adicionar emoji"
                aria-expanded={showEmojiPicker}
              >
                <i className="fa-solid fa-face-smile me-1" aria-hidden="true" />
                Emoji
              </button>
              <button
                type="button"
                className="btn btn-sm btn-outline-primary"
                onClick={() => imageInputRef.current?.click()}
                aria-label="Adicionar imagem"
              >
                <i className="fa-solid fa-image me-1" aria-hidden="true" />
                Imagem
              </button>
            </div>
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              className="d-none"
              aria-hidden="true"
              onChange={handleImageFile}
            />
          </div>

          {/* Emoji picker */}
          {showEmojiPicker && (
            <div className="border rounded p-2">
              <EmojiPicker onSelect={handleSelectEmoji} />
            </div>
          )}

          {/* Overlay list */}
          <div className="border rounded">
            <p className="small text-secondary mb-0 px-2 pt-2">Camadas</p>
            <OverlayList />
          </div>

          {/* Selected overlay form */}
          {selectedOverlay?.type === 'text' && (
            <div className="border rounded">
              <p className="small text-secondary mb-0 px-2 pt-2">Editar texto</p>
              <TextOverlayForm overlay={selectedOverlay as TextOverlay} videoCurrentTime={videoCurrentTime} />
            </div>
          )}
          {selectedOverlay?.type === 'image' && (
            <div className="border rounded">
              <p className="small text-secondary mb-0 px-2 pt-2">Editar imagem</p>
              <ImageOverlayForm overlay={selectedOverlay as ImageOverlay} videoCurrentTime={videoCurrentTime} />
            </div>
          )}
          {selectedOverlay?.type === 'emoji' && (
            <div className="border rounded">
              <p className="small text-secondary mb-0 px-2 pt-2">Editar emoji</p>
              <EmojiOverlayForm overlay={selectedOverlay as EmojiOverlay} videoCurrentTime={videoCurrentTime} />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
