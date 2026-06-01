import { useState, useRef, useEffect, useCallback, type RefObject } from 'react'

export interface UseReversePlaybackReturn {
  isReversing: boolean
  startReverse: () => void
  stopReverse: () => void
}

export function useReversePlayback(
  videoRef: RefObject<HTMLVideoElement | null>,
  fps: number,
): UseReversePlaybackReturn {
  const [isReversing, setIsReversing] = useState(false)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const stopReverse = useCallback(() => {
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
    setIsReversing(false)
  }, [])

  const startReverse = useCallback(() => {
    const video = videoRef.current
    if (!video) return
    video.pause()
    setIsReversing(true)
    intervalRef.current = setInterval(() => {
      const v = videoRef.current
      if (!v || v.currentTime <= 0) {
        stopReverse()
        return
      }
      v.currentTime = Math.max(0, v.currentTime - 1 / fps)
    }, 1000 / fps)
  }, [videoRef, fps, stopReverse])

  useEffect(() => {
    return () => {
      if (intervalRef.current !== null) clearInterval(intervalRef.current)
    }
  }, [])

  return { isReversing, startReverse, stopReverse }
}
