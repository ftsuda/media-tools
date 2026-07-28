import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ExportProgress } from '../../../shared/components/ExportProgress'
import { useVideoPlayerContext } from '../../../shared/player/VideoPlayerProvider'
import { useMediaStore } from '../../../shared/stores/mediaStore'
import { sendSegmentsToTextArt } from '../../../shared/utils/sendMediaToTool'
import { useFrameExtractorStore } from '../store/frameExtractorStore'
import { useClipExport, useExportSupport, type ClipFormat } from '../../../shared/export'
import { useGifExport } from '../hooks/useGifExport'
import { recommendedBitrate } from '../../../shared/utils/recommendedBitrate'

interface ClipSectionProps {
  /** Nome-base do arquivo salvo (sem extensão). */
  baseName?: string
}

/**
 * Exportação dos trechos do Frame Extractor.
 *
 * T141 — a barra de busca, a marcação e a lista de trechos saíram daqui para o
 * `VideoWorkbench`, junto com o efeito que rastreava `currentTime`/`duration`
 * por listeners próprios. Sobrou o que é de fato exclusivo desta ferramenta:
 * as opções de saída, o GIF e a passagem para o TextArt.
 */
export function ClipSection({ baseName }: ClipSectionProps) {
  const segments = useFrameExtractorStore((s) => s.segments)
  const file = useMediaStore((s) => s.file)
  const { videoRef } = useVideoPlayerContext()

  const [bitrate, setBitrate] = useState(5)
  const [noAudio, setNoAudio] = useState(false)
  const [outputHeight, setOutputHeight] = useState<number | null>(null)
  const [outputFormat, setOutputFormat] = useState<ClipFormat>('mp4')

  const navigate = useNavigate()
  const { start, cancel, isExporting, progress, error, clearError } = useClipExport({ baseName })
  const { exportGif, isExportingGif, gifProgress } = useGifExport(videoRef, baseName)
  // T146 — a recusa é descoberta ao carregar o arquivo, não no meio da
  // exportação (DT-021). O GIF não passa por WebCodecs: ele desenha o
  // `<video>` no canvas, e por isso continua disponível mesmo aqui
  const support = useExportSupport(file)

  const isBusy = isExporting || isExportingGif

  function handleOutputHeightChange(value: string) {
    const height = value === 'original' ? null : parseInt(value, 10)
    setOutputHeight(height)
    // Ajusta o bitrate ao recomendado para a nova resolução;
    // o slider continua disponível para ajuste fino
    const effectiveHeight = height ?? videoRef.current?.videoHeight ?? 0
    setBitrate(recommendedBitrate(effectiveHeight))
  }

  async function handleExport() {
    if (!file) return
    clearError()
    await start({
      file,
      segments,
      format: outputFormat,
      outputHeight,
      videoBitrate: bitrate * 1_000_000,
      audio: !noAudio,
    })
  }

  async function handleSendSegments() {
    const current = useMediaStore.getState().file
    if (!current || segments.length === 0) return
    await sendSegmentsToTextArt(current, segments)
    navigate('/textart')
  }

  return (
    <div className="d-flex flex-column gap-2">
      <p className="small text-secondary mb-0">Exportar trechos</p>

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
            disabled={isBusy}
            aria-label="Bitrate de gravação do trecho"
            onChange={(e) => setBitrate(parseInt(e.target.value, 10))}
          />
        </label>

        <label className="form-check-label d-flex align-items-center gap-1 small">
          <input
            type="checkbox"
            className="form-check-input"
            checked={noAudio}
            disabled={isBusy}
            aria-label="Salvar trecho sem áudio"
            onChange={(e) => setNoAudio(e.target.checked)}
          />
          Sem áudio
        </label>

        <label className="d-flex align-items-center gap-1 small">
          Saída:
          <select
            className="form-select form-select-sm"
            style={{ width: 'auto' }}
            value={outputHeight ?? 'original'}
            disabled={isBusy}
            aria-label="Resolução de saída do trecho"
            title="Redimensiona a saída (apenas ampliação/redução — não reconstrói detalhes)"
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
            disabled={isBusy}
            aria-label="Formato de saída do trecho"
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
            disabled={segments.length === 0 || !file || isExportingGif || !support.supported}
            aria-label="Exportar trecho"
            title={
              support.reason ??
              (segments.length === 0
                ? 'Marque ao menos um segmento'
                : 'Decodifica só os trechos marcados e escreve o arquivo')
            }
          >
            <i className="fa-solid fa-file-export" aria-hidden="true" />
            {' '}Exportar trecho
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-sm btn-secondary"
            onClick={cancel}
            aria-label="Cancelar exportação do trecho"
          >
            <i className="fa-solid fa-xmark" aria-hidden="true" />
            {' '}Cancelar
          </button>
        )}

        <button
          type="button"
          className="btn btn-sm btn-outline-danger"
          onClick={exportGif}
          disabled={segments.length === 0 || isBusy}
          aria-label="Exportar trecho como GIF"
          title={segments.length === 0 ? 'Marque ao menos um segmento' : 'Exporta os segmentos como GIF animado (10 fps, máx. 480px)'}
        >
          <i className="fa-solid fa-image" aria-hidden="true" />
          {' '}{isExportingGif ? `Gerando GIF... ${Math.round(gifProgress * 100)}%` : 'Exportar GIF'}
        </button>

        <button
          type="button"
          className="btn btn-sm btn-outline-primary"
          onClick={handleSendSegments}
          disabled={segments.length === 0 || isBusy}
          aria-label="Enviar trechos para o TextArt"
          title={segments.length === 0
            ? 'Marque ao menos um segmento'
            : 'Abre o mesmo vídeo no TextArt com estes trechos pré-marcados'}
        >
          <i className="fa-solid fa-font" aria-hidden="true" />
          {' '}Usar no TextArt
        </button>
      </div>

      {support.reason && (
        <p className="small text-warning mb-0" role="status">
          <i className="fa-solid fa-triangle-exclamation me-1" aria-hidden="true" />
          {support.reason}
          {support.supported
            ? ' Ainda assim dá para tentar exportar.'
            : ' O GIF continua disponível.'}
        </p>
      )}

      <ExportProgress active={isExporting} progress={progress} error={error} />
    </div>
  )
}
