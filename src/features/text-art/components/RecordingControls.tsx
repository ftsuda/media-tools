import { useState } from 'react'
import { useTextArtStore } from '../store/textArtStore'
import type { RefObject } from 'react'
import { useMediaRecorder } from '../hooks/useMediaRecorder'

interface RecordingControlsProps {
  canvasRef: RefObject<HTMLCanvasElement | null>
  videoRef?: RefObject<HTMLVideoElement | null>
}

export function RecordingControls({ canvasRef, videoRef }: RecordingControlsProps) {
  const [bitrate, setBitrate] = useState(5)
  const [noAudio, setNoAudio] = useState(false)
  const recordingState = useTextArtStore((s) => s.recordingState)
  const { startRecording, stopRecording } = useMediaRecorder(canvasRef, videoRef)

  const isRecording = recordingState === 'recording'
  const isStopping = recordingState === 'stopping'

  return (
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
          disabled={isRecording || isStopping}
          aria-label="Bitrate de gravação"
          onChange={(e) => setBitrate(parseInt(e.target.value, 10))}
        />
      </label>

      <label className="form-check-label d-flex align-items-center gap-1 small">
        <input
          type="checkbox"
          className="form-check-input"
          checked={noAudio}
          disabled={isRecording || isStopping}
          aria-label="Sem áudio"
          onChange={(e) => setNoAudio(e.target.checked)}
        />
        Sem áudio
      </label>

      {!isRecording && !isStopping ? (
        <button
          type="button"
          className="btn btn-sm btn-danger"
          onClick={() => startRecording(bitrate, noAudio)}
          aria-label="Iniciar gravação"
        >
          <i className="fa-solid fa-circle" aria-hidden="true" />
          {' '}Gravar
        </button>
      ) : (
        <button
          type="button"
          className="btn btn-sm btn-secondary"
          onClick={stopRecording}
          disabled={isStopping}
          aria-label="Parar gravação"
        >
          <i className="fa-solid fa-square" aria-hidden="true" />
          {' '}{isStopping ? 'Parando...' : 'Parar'}
        </button>
      )}
    </div>
  )
}
