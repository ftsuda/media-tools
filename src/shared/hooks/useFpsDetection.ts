import { useState, useRef, useEffect, type RefObject } from 'react'
import { normalizeFps } from '../utils/math'
import type { VideoFrameCallbackMetadata } from '../../types'

export interface UseFpsDetectionReturn {
  detectedFps: number | null
  isDetecting: boolean
}

const SAMPLE_COUNT = 10

export function useFpsDetection(videoRef: RefObject<HTMLVideoElement | null>): UseFpsDetectionReturn {
  const [detectedFps, setDetectedFps] = useState<number | null>(null)
  const [isDetecting, setIsDetecting] = useState(false)
  const samplesRef = useRef<number[]>([])
  const handleRef = useRef<number>(0)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    function onFrame(_now: DOMHighResTimeStamp, metadata: VideoFrameCallbackMetadata) {
      samplesRef.current.push(metadata.mediaTime)

      if (samplesRef.current.length <= SAMPLE_COUNT) {
        handleRef.current = video!.requestVideoFrameCallback(onFrame)
        return
      }

      const deltas: number[] = []
      for (let i = 1; i < samplesRef.current.length; i++) {
        deltas.push(samplesRef.current[i]! - samplesRef.current[i - 1]!)
      }
      const avgDelta = deltas.reduce((a, b) => a + b, 0) / deltas.length
      setDetectedFps(normalizeFps(1 / avgDelta))
      setIsDetecting(false)
    }

    function startDetection() {
      samplesRef.current = []
      setIsDetecting(true)
      setDetectedFps(null)
      handleRef.current = video!.requestVideoFrameCallback(onFrame)
    }

    video.addEventListener('loadedmetadata', startDetection)
    return () => {
      video.removeEventListener('loadedmetadata', startDetection)
      if (handleRef.current) video.cancelVideoFrameCallback(handleRef.current)
    }
  }, [videoRef])

  return { detectedFps, isDetecting }
}
