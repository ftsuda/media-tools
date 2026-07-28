import { useState } from 'react'
import type { RefObject } from 'react'
import { useTextArtStore } from '../store/textArtStore'
import { createOverlayComposer } from '../utils/overlayComposer'
import { mediaDrawable } from '../utils/drawBlurredBg'
import { ExportProgress } from '../../../shared/components/ExportProgress'
import { useClipExport, useExportSupport, type ClipFormat } from '../../../shared/export'
// Direto do módulo, e não da barrica: é uma função pura de aritmética de
// dimensões, e a barrica arrasta o mediabunny junto
import { resolveOutputSize } from '../../../shared/export/composer'
import { recommendedBitrate } from '../../../shared/utils/recommendedBitrate'
import type { MediaType } from '../../../types'

/** Cadência da saída quando a fonte é uma imagem, que não tem fps próprio. */
const STILL_FPS = 30

interface ExportControlsProps {
  /** Canvas de edição — define a resolução exata da saída. */
  canvasRef: RefObject<HTMLCanvasElement | null>
  /** Mídia carregada, usada como fonte quando é imagem estática. */
  mediaRef: RefObject<HTMLImageElement | HTMLVideoElement | null>
  mediaType: MediaType
  /** Arquivo de vídeo da fonte; `null` para imagem. */
  file: Blob | null
}

/**
 * T129 — Exportação do TextArt.
 *
 * Substitui o `RecordingControls`. O canvas de pré-visualização deixa de ser
 * capturado: o `overlayComposer` desenha quadro e overlays direto no canvas de
 * saída (T128), e a duração vem sempre dos instantes inicial e final do trecho
 * — com vídeo, decodificando a fonte; com imagem, repetindo o mesmo quadro.
 */
export function ExportControls({ canvasRef, mediaRef, mediaType, file }: ExportControlsProps) {
  const [bitrate, setBitrate] = useState(5)
  const [noAudio, setNoAudio] = useState(false)
  const [outputFormat, setOutputFormat] = useState<ClipFormat>('mp4')
  const [outputHeight, setOutputHeight] = useState<number | null>(null)

  const segments = useTextArtStore((s) => s.segments)
  const blurredBgMode = useTextArtStore((s) => s.blurredBgMode)
  const stillDuration = useTextArtStore((s) => s.stillDuration)

  const { start, cancel, isExporting, progress, error, clearError } = useClipExport({
    baseName: 'textart',
  })
  const isVideo = mediaType === 'video'

  // T146 — com imagem estática não há fonte a abrir, e mandar o PNG ao
  // verificador de vídeo o faria recusar a exportação que ele deveria liberar.
  // `useExportSupport(null)` checa só o codificador, que continua sendo exigido
  const support = useExportSupport(isVideo ? file : null)

  const canExport =
    support.supported && (isVideo ? file !== null : stillDuration > 0 || segments.length > 0)

  function handleOutputHeightChange(value: string) {
    const height = value === 'original' ? null : parseInt(value, 10)
    setOutputHeight(height)
    // Mesmo comportamento do Frame Extractor: o bitrate acompanha a resolução,
    // e o slider continua livre para ajuste fino
    setBitrate(recommendedBitrate(height ?? canvasRef.current?.height ?? 0))
  }

  async function handleExport() {
    const canvas = canvasRef.current
    if (!canvas) return
    clearError()

    const media = mediaRef.current
    // A saída pode ter outra resolução que não a do canvas de edição, e as
    // coordenadas dos overlays são as DELE: o compositor recebe esse espaço e
    // escala o desenho (T153)
    const design = { width: canvas.width, height: canvas.height }
    const size = resolveOutputSize(design, outputHeight)

    const composer = createOverlayComposer({
      // Lido a cada quadro: o estado do store é a fonte da verdade
      overlays: () => useTextArtStore.getState().overlays,
      blurredBgMode,
      still: !isVideo && media ? mediaDrawable(media) : null,
      designSize: design,
    })

    await start({
      file: isVideo ? file : null,
      still: isVideo
        ? null
        : {
            width: canvas.width,
            height: canvas.height,
            fps: STILL_FPS,
            duration: stillDuration,
          },
      segments,
      // Sem trecho marcado, exporta a mídia inteira — como sempre foi aqui
      fullWhenEmpty: true,
      outputSize: size,
      composer,
      format: outputFormat,
      videoBitrate: bitrate * 1_000_000,
      audio: !noAudio,
    })
  }

  return (
    <div className="d-flex flex-column gap-2">
      <div className="d-flex align-items-center gap-3 flex-wrap">
        <label className="d-flex align-items-center gap-2 small">
          Bitrate: {bitrate} Mbps
          <input
            type="range"
            className="form-range"
            style={{ width: 100 }}
            min={2}
            max={25}
            step={1}
            value={bitrate}
            disabled={isExporting}
            aria-label="Bitrate de gravação"
            onChange={(e) => setBitrate(parseInt(e.target.value, 10))}
          />
        </label>

        {isVideo && (
          <label className="form-check-label d-flex align-items-center gap-1 small">
            <input
              type="checkbox"
              className="form-check-input"
              checked={noAudio}
              disabled={isExporting}
              aria-label="Sem áudio"
              onChange={(e) => setNoAudio(e.target.checked)}
            />
            Sem áudio
          </label>
        )}

        <label className="d-flex align-items-center gap-1 small">
          Saída:
          <select
            className="form-select form-select-sm"
            style={{ width: 'auto' }}
            value={outputHeight ?? 'original'}
            disabled={isExporting}
            aria-label="Resolução de saída da gravação"
            title="Redimensiona a saída; os overlays acompanham a escala (apenas ampliação/redução — não reconstrói detalhes)"
            onChange={(e) => handleOutputHeightChange(e.target.value)}
          >
            <option value="original">Original</option>
            <option value={480}>480p</option>
            <option value={720}>720p</option>
            <option value={1080}>1080p</option>
          </select>
        </label>

        <label className="d-flex align-items-center gap-1 small">
          Formato:
          <select
            className="form-select form-select-sm"
            style={{ width: 'auto' }}
            value={outputFormat}
            disabled={isExporting}
            aria-label="Formato de saída da gravação"
            title="O contêiner é escrito direto pelo codificador — não há conversão depois"
            onChange={(e) => setOutputFormat(e.target.value as ClipFormat)}
          >
            <option value="mp4">MP4 (H.264)</option>
            <option value="webm">WebM (VP9)</option>
          </select>
        </label>

        {!isExporting ? (
          <button
            type="button"
            className="btn btn-sm btn-danger"
            onClick={handleExport}
            disabled={!canExport}
            aria-label="Exportar vídeo"
            title={
              support.reason ??
              (segments.length === 0
                ? 'Sem trechos marcados, exporta a mídia inteira'
                : 'Exporta os trechos marcados com os overlays aplicados')
            }
          >
            <i className="fa-solid fa-file-export" aria-hidden="true" />
            {' '}Exportar vídeo
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-sm btn-secondary"
            onClick={cancel}
            aria-label="Cancelar exportação"
          >
            <i className="fa-solid fa-xmark" aria-hidden="true" />
            {' '}Cancelar
          </button>
        )}
      </div>

      {support.reason && (
        <p className="small text-warning mb-0" role="status">
          <i className="fa-solid fa-triangle-exclamation me-1" aria-hidden="true" />
          {support.reason}
        </p>
      )}

      <ExportProgress active={isExporting} progress={progress} error={error} />
    </div>
  )
}
