import { useState } from 'react'
import type { RefObject } from 'react'
import { GIFEncoder, quantize, applyPalette } from 'gifenc'
import { useFrameExtractorStore } from '../store/frameExtractorStore'
import { collectSegmentTimes } from '../utils/collectSegmentTimes'
import { downloadBlob } from '../../../shared/utils/download'

const GIF_FPS = 10
const GIF_MAX_WIDTH = 480
const SEEK_TIMEOUT_MS = 2000

function seekTo(video: HTMLVideoElement, time: number): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      video.removeEventListener('seeked', onSeeked)
      resolve()
    }, SEEK_TIMEOUT_MS)
    const onSeeked = () => {
      clearTimeout(timer)
      resolve()
    }
    video.addEventListener('seeked', onSeeked, { once: true })
    video.currentTime = time
  })
}

/**
 * Exporta os segmentos marcados como GIF animado: percorre os instantes
 * de cada trecho (10 fps), desenha o frame num canvas reduzido (máx. 480px)
 * e codifica com gifenc — tudo no navegador, sem reprodução em tempo real.
 */
export function useGifExport(
  videoRef: RefObject<HTMLVideoElement | null>,
  baseName = 'video',
) {
  const [isExportingGif, setIsExportingGif] = useState(false)
  const [gifProgress, setGifProgress] = useState(0)

  async function exportGif(): Promise<void> {
    const video = videoRef.current
    if (!video || isExportingGif) return

    const segments = useFrameExtractorStore.getState().segments
    const times = collectSegmentTimes(segments, GIF_FPS)
    if (times.length === 0) return

    const scale = Math.min(1, GIF_MAX_WIDTH / (video.videoWidth || GIF_MAX_WIDTH))
    const width = Math.max(1, Math.round((video.videoWidth || GIF_MAX_WIDTH) * scale))
    const height = Math.max(1, Math.round((video.videoHeight || GIF_MAX_WIDTH) * scale))

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'

    video.pause()
    const previousTime = video.currentTime

    setIsExportingGif(true)
    setGifProgress(0)

    try {
      const encoder = GIFEncoder()
      const delay = Math.round(1000 / GIF_FPS)

      for (let i = 0; i < times.length; i++) {
        await seekTo(video, times[i])
        ctx.drawImage(video, 0, 0, width, height)
        const { data } = ctx.getImageData(0, 0, width, height)
        const palette = quantize(data, 256)
        const indexed = applyPalette(data, palette)
        encoder.writeFrame(indexed, width, height, { palette, delay })
        setGifProgress((i + 1) / times.length)
      }

      encoder.finish()
      const blob = new Blob([encoder.bytes() as unknown as BlobPart], { type: 'image/gif' })
      downloadBlob(blob, `${baseName}-trecho.gif`)
    } finally {
      setIsExportingGif(false)
      video.currentTime = previousTime
    }
  }

  return { exportGif, isExportingGif, gifProgress }
}
