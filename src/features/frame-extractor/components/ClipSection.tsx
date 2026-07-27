import { useState, useEffect } from 'react'
import type { RefObject } from 'react'
import { useNavigate } from 'react-router-dom'
import { SeekBarWithSegments } from '../../../shared/components/SeekBarWithSegments'
import { SegmentEditor } from '../../../shared/components/SegmentEditor'
import { useMediaStore } from '../../../shared/stores/mediaStore'
import { sendSegmentsToTextArt } from '../../../shared/utils/sendMediaToTool'
import { useFrameExtractorStore } from '../store/frameExtractorStore'
import { useClipRecorder, type ClipOutputFormat } from '../hooks/useClipRecorder'
import { useGifExport } from '../hooks/useGifExport'
import { recommendedBitrate } from '../utils/recommendedBitrate'
import type { Segment } from '../../../types'

interface ClipSectionProps {
  videoRef: RefObject<HTMLVideoElement | null>
  /** URL da mídia atual — religa os listeners quando o vídeo troca. */
  mediaUrl: string
  /** Nome-base do arquivo salvo (sem extensão). */
  baseName?: string
}

/**
 * Seção "Trechos do vídeo" do Frame Extractor: marcar segmentos,
 * visualizá-los na barra e gravar/baixar o trecho reproduzido.
 */
export function ClipSection({ videoRef, mediaUrl, baseName }: ClipSectionProps) {
  const segments = useFrameExtractorStore((s) => s.segments)
  const addSegment = useFrameExtractorStore((s) => s.addSegment)
  const removeSegment = useFrameExtractorStore((s) => s.removeSegment)
  const recordingState = useFrameExtractorStore((s) => s.recordingState)

  const [bitrate, setBitrate] = useState(5)
  const [noAudio, setNoAudio] = useState(false)
  const [outputHeight, setOutputHeight] = useState<number | null>(null)
  const [outputFormat, setOutputFormat] = useState<ClipOutputFormat>('auto')
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)

  const navigate = useNavigate()
  const { startRecording, stopRecording } = useClipRecorder(videoRef, baseName)
  const { exportGif, isExportingGif, gifProgress } = useGifExport(videoRef, baseName)

  const isRecording = recordingState === 'recording'
  const isStopping = recordingState === 'stopping'
  const isConverting = recordingState === 'converting'
  const isBusy = isRecording || isStopping || isConverting || isExportingGif

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    const onTimeUpdate = () => setCurrentTime(video.currentTime)
    const onDurationChange = () => setDuration(video.duration || 0)

    // Sincroniza imediatamente: a seção pode ser aberta com o vídeo já
    // em andamento/pausado, e timeupdate só dispara durante a reprodução.
    onTimeUpdate()
    onDurationChange()

    video.addEventListener('timeupdate', onTimeUpdate)
    video.addEventListener('seeked', onTimeUpdate)
    video.addEventListener('durationchange', onDurationChange)
    return () => {
      video.removeEventListener('timeupdate', onTimeUpdate)
      video.removeEventListener('seeked', onTimeUpdate)
      video.removeEventListener('durationchange', onDurationChange)
    }
  }, [videoRef, mediaUrl])

  function handleOutputHeightChange(value: string) {
    const height = value === 'original' ? null : parseInt(value, 10)
    setOutputHeight(height)
    // Ajusta o bitrate ao recomendado para a nova resolução;
    // o slider continua disponível para ajuste fino
    const effectiveHeight = height ?? videoRef.current?.videoHeight ?? 0
    setBitrate(recommendedBitrate(effectiveHeight))
  }

  function handleAdd(segment: Segment): string | null {
    if (segment.end <= segment.start) {
      return 'O tempo de fim deve ser maior que o de início.'
    }
    addSegment(segment)
    return null
  }

  async function handleSendSegments() {
    const file = useMediaStore.getState().file
    if (!file || segments.length === 0) return
    await sendSegmentsToTextArt(file, segments)
    navigate('/textart')
  }

  return (
    <div className="border rounded p-2 d-flex flex-column gap-2">
      <p className="small text-secondary mb-0">Trechos do vídeo</p>

      <SeekBarWithSegments
        duration={duration}
        currentTime={currentTime}
        segments={segments}
        onSeek={(t) => {
          if (videoRef.current) videoRef.current.currentTime = t
        }}
      />

      <SegmentEditor
        currentTime={currentTime}
        segments={segments}
        onAdd={handleAdd}
        onRemove={removeSegment}
      />

      <div className="d-flex align-items-center gap-3 flex-wrap border-top pt-2">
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
            disabled={isRecording || isStopping}
            aria-label="Bitrate de gravação do trecho"
            onChange={(e) => setBitrate(parseInt(e.target.value, 10))}
          />
        </label>

        <label className="form-check-label d-flex align-items-center gap-1 small">
          <input
            type="checkbox"
            className="form-check-input"
            checked={noAudio}
            disabled={isRecording || isStopping}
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
            title="MP4 converte após a gravação (vídeo sem perda; áudio re-encodado para AAC)"
            onChange={(e) => setOutputFormat(e.target.value as ClipOutputFormat)}
          >
            <option value="auto">MKV (rápido)</option>
            <option value="mp4">MP4 (compatível)</option>
          </select>
        </label>

        {!isRecording && !isStopping ? (
          <button
            type="button"
            className="btn btn-sm btn-danger"
            onClick={() => startRecording(bitrate, noAudio, outputHeight, outputFormat)}
            disabled={segments.length === 0 || isExportingGif || isConverting}
            aria-label="Salvar trecho"
            title={segments.length === 0 ? 'Marque ao menos um segmento' : 'Reproduz os segmentos e salva o vídeo'}
          >
            <i className="fa-solid fa-circle" aria-hidden="true" />
            {' '}{isConverting ? 'Convertendo para MP4...' : 'Salvar trecho'}
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-sm btn-secondary"
            onClick={stopRecording}
            disabled={isStopping}
            aria-label="Parar gravação do trecho"
          >
            <i className="fa-solid fa-square" aria-hidden="true" />
            {' '}{isStopping ? 'Parando...' : 'Parar'}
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
            : 'Abre o mesmo vídeo no TextArt com estes trechos pré-marcados para gravação'}
        >
          <i className="fa-solid fa-font" aria-hidden="true" />
          {' '}Usar no TextArt
        </button>
      </div>
    </div>
  )
}
