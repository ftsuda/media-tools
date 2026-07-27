import { useState, useEffect, type RefObject } from 'react'
import { useVideoPlayer } from '../hooks/useVideoPlayer'
import { useFrameStep } from '../hooks/useFrameStep'
import { useKeyboardFrameStep } from '../hooks/useKeyboardFrameStep'
import { useReversePlayback } from '../hooks/useReversePlayback'
import { useFpsDetection } from '../hooks/useFpsDetection'
import { formatTime } from '../utils/formatTime'
import { STANDARD_FPS } from '../utils/math'

interface VideoPlayerProps {
  url: string
  videoRef?: RefObject<HTMLVideoElement | null>
  hideVideo?: boolean
  videoMaxHeight?: string
}

export function VideoPlayer({ url, videoRef: externalRef, hideVideo = false, videoMaxHeight }: VideoPlayerProps) {
  const { videoRef, isPlaying, currentTime, duration, isMuted, togglePlay, seek, toggleMute } =
    useVideoPlayer(url, externalRef)
  const [fps, setFps] = useState(30)
  const { stepForward, stepBackward } = useFrameStep(videoRef, fps)
  // Setas ← → percorrem frames quando o vídeo está pausado
  useKeyboardFrameStep(videoRef, stepForward, stepBackward)
  const { isReversing, startReverse, stopReverse } = useReversePlayback(videoRef, fps)
  const { detectedFps, isDetecting } = useFpsDetection(videoRef)

  useEffect(() => {
    if (detectedFps !== null) setFps(detectedFps)
  }, [detectedFps])

  function handleReverseClick() {
    isReversing ? stopReverse() : startReverse()
  }

  return (
    <div className="video-player d-flex flex-column gap-2">
      <video
        ref={videoRef}
        src={url}
        className="w-100"
        style={{
          ...(hideVideo ? { display: 'none' } : {}),
          ...(videoMaxHeight ? { maxHeight: videoMaxHeight } : {}),
        }}
      />

      <input
        type="range"
        role="slider"
        aria-label="Seek"
        data-video-seek="true"
        min={0}
        max={duration || 0}
        step={1 / fps}
        value={currentTime}
        onChange={(e) => seek(Number(e.target.value))}
        className="form-range"
      />

      <div className="d-flex align-items-center gap-2 flex-wrap">
        <button
          type="button"
          className="btn btn-sm btn-primary"
          aria-label={isPlaying ? 'Pause' : 'Play'}
          onClick={togglePlay}
        >
          <i className={`fa-solid fa-${isPlaying ? 'pause' : 'play'}`} aria-hidden="true" />
        </button>

        <button
          type="button"
          className={`btn btn-sm ${isReversing ? 'btn-warning' : 'btn-outline-secondary'}`}
          aria-label="Reverso"
          onClick={handleReverseClick}
        >
          <i className="fa-solid fa-backward" aria-hidden="true" />
        </button>

        <button
          type="button"
          className="btn btn-sm btn-outline-secondary"
          aria-label="Frame anterior"
          onClick={stepBackward}
        >
          <i className="fa-solid fa-backward-step" aria-hidden="true" />
        </button>

        <button
          type="button"
          className="btn btn-sm btn-outline-secondary"
          aria-label="Próximo frame"
          onClick={stepForward}
        >
          <i className="fa-solid fa-forward-step" aria-hidden="true" />
        </button>

        <button
          type="button"
          className="btn btn-sm btn-outline-secondary"
          aria-label={isMuted ? 'Ativar som' : 'Mutar som'}
          onClick={toggleMute}
        >
          <i className={`fa-solid fa-volume-${isMuted ? 'xmark' : 'high'}`} aria-hidden="true" />
        </button>

        <span className="font-monospace small">{formatTime(currentTime)}</span>

        <label className="d-flex align-items-center gap-1 small ms-auto">
          {isDetecting && (
            <span className="badge bg-info text-dark" title="Detectando FPS">•</span>
          )}
          <span>FPS</span>
          <select
            className="form-select form-select-sm"
            aria-label="FPS"
            value={fps}
            onChange={(e) => setFps(Number(e.target.value))}
          >
            {STANDARD_FPS.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  )
}
