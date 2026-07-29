import { useState, useCallback, type RefObject } from 'react'
import { useCaptureFrame } from './useCaptureFrame'
import { useFrameExtractorStore } from '../store/frameExtractorStore'
import { extractionTimes, type ExtractionRange } from '../utils/extractionTimes'

export type AutoExtractionOptions = ExtractionRange

export function useAutoExtraction(videoRef: RefObject<HTMLVideoElement | null>) {
  const [isExtracting, setIsExtracting] = useState(false)
  const [progress, setProgress] = useState(0)
  const addFrame = useFrameExtractorStore((s) => s.addFrame)
  const { captureFrame } = useCaptureFrame(videoRef)

  const extract = useCallback(
    async (range: AutoExtractionOptions) => {
      const video = videoRef.current
      if (!video || isExtracting) return

      setIsExtracting(true)
      setProgress(0)

      // Lido no momento da extração, e não por seletor: o hook não precisa
      // re-renderizar a cada trecho marcado para enxergar a lista atual
      const { segments } = useFrameExtractorStore.getState()
      const times = extractionTimes(segments, video.duration, range)

      for (const [i, time] of times.entries()) {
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
