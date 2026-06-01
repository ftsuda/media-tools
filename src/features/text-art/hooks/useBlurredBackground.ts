export interface BlurredLayout {
  outWidth: number
  outHeight: number
  videoX: number
  videoY: number
  videoW: number
  videoH: number
}

export function computeBlurredLayout(videoWidth: number, videoHeight: number): BlurredLayout {
  const longerSide = Math.max(videoWidth, videoHeight)
  const outHeight = longerSide
  const outWidth = Math.round(longerSide * (9 / 16))

  // Scale video to fit width
  const scaleW = outWidth / videoWidth
  const scaleH = outHeight / videoHeight
  const scale = Math.min(scaleW, scaleH)

  const videoW = Math.round(videoWidth * scale)
  const videoH = Math.round(videoHeight * scale)
  const videoX = Math.round((outWidth - videoW) / 2)
  const videoY = Math.round((outHeight - videoH) / 2)

  return { outWidth, outHeight, videoX, videoY, videoW, videoH }
}

export function useBlurredBackground() {
  function renderBlurred(
    ctx: CanvasRenderingContext2D,
    canvas: HTMLCanvasElement,
    media: HTMLVideoElement | HTMLImageElement,
  ) {
    const w = canvas.width
    const h = canvas.height

    ctx.save()

    // Draw blurred background (full canvas)
    ctx.filter = 'blur(20px)'
    ctx.drawImage(media, -20, -20, w + 40, h + 40)

    ctx.filter = 'none'
    ctx.restore()

    // Draw centered video on top
    const videoW = media instanceof HTMLVideoElement ? media.videoWidth || w : (media as HTMLImageElement).naturalWidth || w
    const videoH = media instanceof HTMLVideoElement ? media.videoHeight || h : (media as HTMLImageElement).naturalHeight || h
    const scale = Math.min(w / videoW, h / videoH)
    const dw = videoW * scale
    const dh = videoH * scale
    const dx = (w - dw) / 2
    const dy = (h - dh) / 2

    ctx.drawImage(media, dx, dy, dw, dh)
  }

  return { renderBlurred, computeBlurredLayout }
}
