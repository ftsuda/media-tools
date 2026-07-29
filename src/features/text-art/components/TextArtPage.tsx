import { useState, useEffect, useRef } from 'react'
import { EmptyDropZone } from '../../../shared/components/EmptyDropZone'
import { WorkspacePanels } from '../../../shared/components/WorkspacePanels'
import { VideoPlayerProvider } from '../../../shared/player/VideoPlayerProvider'
import { VideoWorkbench } from '../../../shared/player/VideoWorkbench'
import { useVideoController } from '../../../shared/player/useVideoController'
import { ZoomControls } from '../../../shared/components/ZoomControls'
import { useMediaLoader } from '../../../shared/hooks/useMediaLoader'
import { useZoom } from '../../../shared/hooks/useZoom'
import { useMediaStore } from '../../../shared/stores/mediaStore'
import { useAssetStore } from '../../../shared/stores/assetStore'
import { useTextArtStore } from '../store/textArtStore'
import { useCanvasRenderer } from '../hooks/useCanvasRenderer'
import { useCanvasInteraction } from '../hooks/useCanvasInteraction'
import { useAutoSave } from '../hooks/useAutoSave'
import { useRestoreTextArt } from '../hooks/useRestoreTextArt'
import type { SnapGuide } from '../hooks/useSnapGuides'
import type { OverlayBoundsMap } from '../hooks/useCanvasRenderer'
import { ExportControls } from './ExportControls'
import { AnimationEditor } from './AnimationEditor'
import { OverlayList } from './OverlayList'
import { TextOverlayForm } from './TextOverlayForm'
import { ImageOverlayForm } from './ImageOverlayForm'
import { EmojiOverlayForm } from './EmojiOverlayForm'
import { EmojiPicker } from './EmojiPicker'
import { canvasDisplayStyle } from '../utils/canvasDisplayStyle'
import { saveFrame } from '../utils/saveFrame'
import { getMediaSignature, persistTextArtMediaSignature } from '../utils/sessionMeta'
import type { TextOverlay, ImageOverlay, EmojiOverlay } from '../../../types'

/**
 * Altura máxima do canvas com zoom 1. Precisa sobrar espaço na janela para a
 * barra de posição, o transporte, os trechos e a exportação — todos abaixo dele
 * na mesma coluna.
 */
const MAX_CANVAS_HEIGHT = '52vh'

export function TextArtPage() {
  const [file, setFile] = useState<File | null>(() => {
    const { file: f, sourceTool } = useMediaStore.getState()
    return sourceTool === 'textart' ? f : null
  })
  const [format, setFormat] = useState<'png' | 'jpeg'>('png')
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const { zoom, zoomIn, zoomOut, resetZoom, min: zoomMin, max: zoomMax } = useZoom()
  const [naturalFit, setNaturalFit] = useState({ w: 0, h: 0 })
  const [canvasAspect, setCanvasAspect] = useState(0)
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
  const stillDuration = useTextArtStore((s) => s.stillDuration)
  const setStillDuration = useTextArtStore((s) => s.setStillDuration)

  const selectedOverlay = overlays.find((o) => o.id === selectedOverlayId) ?? null

  // T142 — a linha de tempo é a do vídeo ou, com imagem, a declarada (T129a).
  // O `<video>` continua existindo oculto atrás do canvas: é a fonte de imagem.
  const isVideo = info?.type === 'video'
  const controller = useVideoController({
    url: isVideo ? (info?.url ?? null) : null,
    fallbackDuration: stillDuration,
  })
  const videoRef = controller.videoRef
  const guidesRef = useRef<SnapGuide[]>([])
  const boundsRef = useRef<OverlayBoundsMap>(new Map())
  const { canvasRef, mediaRef, requestRedraw } = useCanvasRenderer(info, videoRef, guidesRef, boundsRef)
  useCanvasInteraction(canvasRef, guidesRef, boundsRef, requestRedraw)
  useAutoSave()
  const { restore } = useRestoreTextArt()

  useEffect(() => {
    restore()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (info && file) {
      setMedia(file, info.url, info.type)
      setSourceTool('textart')
      // Registra qual mídia esta sessão do TextArt usa — permite que outras
      // ferramentas saibam se "o vídeo aberto é o mesmo" ao enviar metadados
      persistTextArtMediaSignature(getMediaSignature(file)).catch(() => {})
    }
  }, [info, file, setMedia, setSourceTool])

  // Reset zoom when media changes
  useEffect(() => {
    resetZoom()
  }, [info, resetZoom])

  // Duas medidas do mesmo canvas, ambas atualizadas pelo mesmo observador:
  //
  // - `naturalFit`: o tamanho EXIBIDO com zoom 1. É a base do zoom — ampliar
  //   parte do que está na tela, não da resolução do arquivo.
  // - `canvasAspect`: a proporção INTRÍNSECA (largura/altura do bitmap). É o que
  //   permite o canvas crescer até a largura da coluna sem distorcer; sem ela,
  //   `max-width` só sabe encolher, e uma mídia menor que a coluna ficava
  //   pequena no canto com o resto da largura sobrando.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const update = () => {
      if (canvas.width > 0 && canvas.height > 0) {
        setCanvasAspect((prev) => {
          const next = canvas.width / canvas.height
          return prev === next ? prev : next
        })
      }
      if (zoom === 1 && canvas.offsetWidth > 0) {
        setNaturalFit(prev =>
          prev.w === canvas.offsetWidth && prev.h === canvas.offsetHeight
            ? prev
            : { w: canvas.offsetWidth, h: canvas.offsetHeight }
        )
      }
    }
    update()
    const obs = new ResizeObserver(update)
    obs.observe(canvas)
    return () => obs.disconnect()
  }, [zoom, canvasRef, info, blurredBgMode])

  function handleFile(f: File) {
    clearAll()
    clearMedia()
    setFile(f)
    setShowEmojiPicker(false)
    resetZoom()
    useAssetStore.getState().addAsset({
      name: f.name,
      blob: f,
      mediaType: f.type.startsWith('video/') ? 'video' : 'image',
      origin: 'upload',
    })
  }

  function handleReset() {
    clearAll()
    clearMedia()
    setFile(null)
    setShowEmojiPicker(false)
    resetZoom()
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
      <EmptyDropZone
        accept="image/*,video/*"
        icon="fa-photo-film"
        message="Arraste uma imagem ou vídeo ou clique para selecionar"
        onFile={handleFile}
      />
    )
  }

  const canvasStyle = canvasDisplayStyle({
    aspect: canvasAspect,
    fit: naturalFit,
    zoom,
    maxHeight: MAX_CANVAS_HEIGHT,
  })

  return (
    <VideoPlayerProvider controller={controller}>
    <WorkspacePanels
      sideLabel="Controles do TextArt"
      toolbar={
        <>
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

          <div className="ms-auto">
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
      center={
        /*
          O canvas é a superfície visível; o `<video>` fica oculto atrás dele,
          servindo de fonte de imagem (`surface="canvas"`). Trechos e
          exportação valem para vídeo E imagem — a imagem não tem duração
          própria, então ela é declarada aqui (T129a).
        */
        <VideoWorkbench
          segmentsStore={useTextArtStore}
          surface="canvas"
          footer={
            <>
              {!isVideo && (
                <label className="d-flex align-items-center gap-2 small mb-0">
                  Duração (s):
                  <input
                    type="number"
                    className="form-control form-control-sm"
                    style={{ width: 90 }}
                    min={0.1}
                    step={0.5}
                    value={stillDuration}
                    aria-label="Duração da linha de tempo da imagem"
                    title="A imagem não tem duração própria: este valor define a linha de tempo em que os trechos são marcados"
                    onChange={(e) => setStillDuration(parseFloat(e.target.value) || 0)}
                  />
                </label>
              )}
              <div>
                <p className="small text-secondary mb-2">Exportação</p>
                <ExportControls
                  canvasRef={canvasRef}
                  mediaRef={mediaRef}
                  mediaType={info.type}
                  file={file}
                />
              </div>
            </>
          }
        >
          <canvas
            ref={canvasRef}
            className="d-block border rounded"
            style={canvasStyle}
            tabIndex={0}
            aria-label="Canvas de edição"
          />
        </VideoWorkbench>
      }
      side={
        <>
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
                <TextOverlayForm overlay={selectedOverlay as TextOverlay} getCurrentTime={controller.time.get} />
              </div>
            )}
            {selectedOverlay?.type === 'image' && (
              <div className="border rounded">
                <p className="small text-secondary mb-0 px-2 pt-2">Editar imagem</p>
                <ImageOverlayForm overlay={selectedOverlay as ImageOverlay} getCurrentTime={controller.time.get} />
              </div>
            )}
            {selectedOverlay?.type === 'emoji' && (
              <div className="border rounded">
                <p className="small text-secondary mb-0 px-2 pt-2">Editar emoji</p>
                <EmojiOverlayForm overlay={selectedOverlay as EmojiOverlay} getCurrentTime={controller.time.get} />
              </div>
            )}

            {/* T129c — a animação existia no store desde sempre, mas não tinha
                onde ser configurada */}
            {selectedOverlay && (
              <div className="border rounded">
                <p className="small text-secondary mb-0 px-2 pt-2">Animação</p>
                <AnimationEditor overlay={selectedOverlay} />
              </div>
            )}
        </>
      }
    />
    </VideoPlayerProvider>
  )
}
