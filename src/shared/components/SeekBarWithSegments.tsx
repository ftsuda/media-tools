import type { Segment } from '../../types'

interface SeekBarWithSegmentsProps {
  duration: number
  currentTime: number
  segments: Segment[]
  onSeek: (t: number) => void
}

export function SeekBarWithSegments({
  duration,
  currentTime,
  segments,
  onSeek,
}: SeekBarWithSegmentsProps) {
  return (
    <div className="position-relative" style={{ height: 32 }}>
      {/* Segment highlights */}
      {segments.map((seg, i) => {
        const left = duration > 0 ? (seg.start / duration) * 100 : 0
        const width = duration > 0 ? ((seg.end - seg.start) / duration) * 100 : 0
        return (
          <div
            key={i}
            role="mark"
            aria-label={`Segmento ${i + 1}`}
            className="position-absolute bg-primary bg-opacity-50 rounded"
            style={{
              left: `${left}%`,
              width: `${width}%`,
              top: '50%',
              transform: 'translateY(-50%)',
              height: 8,
              pointerEvents: 'none',
            }}
          />
        )
      })}

      <input
        type="range"
        className="form-range position-absolute w-100"
        style={{ top: 0, left: 0, margin: 0 }}
        min={0}
        max={duration}
        step={0.01}
        value={currentTime}
        aria-label="Posição do vídeo"
        data-video-seek="true"
        onChange={(e) => onSeek(parseFloat(e.target.value))}
      />
    </div>
  )
}
