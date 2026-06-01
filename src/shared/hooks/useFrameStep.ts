import { useCallback, type RefObject } from 'react'
import { clamp } from '../utils/math'

export function useFrameStep(
  videoRef: RefObject<HTMLVideoElement | null>,
  fps: number,
): { stepForward: () => void; stepBackward: () => void } {
  const delta = 1 / fps

  const stepForward = useCallback(() => {
    const video = videoRef.current
    if (!video) return
    video.pause()
    video.currentTime = clamp(video.currentTime + delta, 0, video.duration)
  }, [videoRef, delta])

  const stepBackward = useCallback(() => {
    const video = videoRef.current
    if (!video) return
    video.pause()
    video.currentTime = clamp(video.currentTime - delta, 0, video.duration)
  }, [videoRef, delta])

  return { stepForward, stepBackward }
}
