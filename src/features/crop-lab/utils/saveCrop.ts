import type { CropSelection, MediaDimensions } from '../../../types'
import { downloadBlob } from '../../../shared/utils/download'

export async function saveCrop(
  imageSrc: string,
  selection: CropSelection,
  naturalWidth: number,
  naturalHeight: number,
  outputSize: MediaDimensions,
  filename: string,
): Promise<void> {
  const img = await loadImage(imageSrc)

  const canvas = document.createElement('canvas')
  canvas.width = outputSize.width
  canvas.height = outputSize.height

  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const sx = selection.x * naturalWidth
  const sy = selection.y * naturalHeight
  const sw = selection.width * naturalWidth
  const sh = selection.height * naturalHeight

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outputSize.width, outputSize.height)

  const isGif = filename.toLowerCase().endsWith('.gif')
  const mimeType = isGif ? 'image/png' : 'image/jpeg'
  const ext = isGif ? 'png' : 'jpg'
  const baseName = filename.replace(/\.[^.]+$/, '')

  canvas.toBlob(
    (blob) => {
      if (blob) downloadBlob(blob, `${baseName}-crop.${ext}`)
    },
    mimeType,
    isGif ? undefined : 0.93,
  )
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}
