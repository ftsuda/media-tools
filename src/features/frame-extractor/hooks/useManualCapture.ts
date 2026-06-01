import type { RefObject } from 'react'
import { useCaptureFrame } from './useCaptureFrame'
import { useFrameExtractorStore } from '../store/frameExtractorStore'

export function useManualCapture(videoRef: RefObject<HTMLVideoElement | null>) {
  const addFrame = useFrameExtractorStore((s) => s.addFrame)
  const { captureFrame } = useCaptureFrame(videoRef)

  function captureManual() {
    const video = videoRef.current
    if (!video) return

    const dataUrl = captureFrame(video.videoWidth || 640, video.videoHeight || 480)
    if (!dataUrl) return

    addFrame({ time: video.currentTime, dataUrl, source: 'manual' })
  }

  return { captureManual }
}
