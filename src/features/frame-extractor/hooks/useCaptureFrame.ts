import type { RefObject } from 'react'

export function useCaptureFrame(videoRef: RefObject<HTMLVideoElement | null>) {
  function captureFrame(width: number, height: number): string | null {
    const video = videoRef.current
    if (!video) return null

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return null

    ctx.drawImage(video, 0, 0, width, height)
    return canvas.toDataURL('image/jpeg', 0.92)
  }

  return { captureFrame }
}
