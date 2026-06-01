import { useState, useCallback, type RefObject } from 'react'
import { useCaptureFrame } from './useCaptureFrame'
import { useFrameExtractorStore } from '../store/frameExtractorStore'

export interface AutoExtractionOptions {
  count: number
  startPct: number
  endPct: number
}

export function useAutoExtraction(videoRef: RefObject<HTMLVideoElement | null>) {
  const [isExtracting, setIsExtracting] = useState(false)
  const [progress, setProgress] = useState(0)
  const addFrame = useFrameExtractorStore((s) => s.addFrame)
  const { captureFrame } = useCaptureFrame(videoRef)

  const extract = useCallback(
    async ({ count, startPct, endPct }: AutoExtractionOptions) => {
      const video = videoRef.current
      if (!video || isExtracting) return

      setIsExtracting(true)
      setProgress(0)

      const duration = video.duration
      const startTime = (duration * startPct) / 100
      const endTime = (duration * endPct) / 100
      const step = count <= 1 ? 0 : (endTime - startTime) / (count - 1)

      for (let i = 0; i < count; i++) {
        const time = startTime + step * i

        await new Promise<void>((resolve) => {
          const onSeeked = () => {
            video.removeEventListener('seeked', onSeeked)
            resolve()
          }
          video.addEventListener('seeked', onSeeked)
          video.currentTime = time
        })

        const dataUrl = captureFrame(video.videoWidth || 640, video.videoHeight || 480)
        if (dataUrl) {
          addFrame({ time, dataUrl, source: 'auto' })
        }

        setProgress(i + 1)
      }

      setIsExtracting(false)
    },
    [videoRef, isExtracting, addFrame, captureFrame],
  )

  return { extract, isExtracting, progress }
}
