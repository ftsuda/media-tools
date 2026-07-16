import type { CropSelection, MediaDimensions } from '../../../types'
import { downloadBlob } from '../../../shared/utils/download'

export interface CropResult {
  blob: Blob
  filename: string
}

/**
 * Renderiza o recorte em um canvas e devolve o Blob + nome de arquivo,
 * sem baixar — permite tanto o download (saveCrop) quanto o envio
 * do resultado para outra ferramenta.
 */
export async function renderCrop(
  imageSrc: string,
  selection: CropSelection,
  naturalWidth: number,
  naturalHeight: number,
  outputSize: MediaDimensions,
  filename: string,
  filter?: string,
): Promise<CropResult | null> {
  const img = await loadImage(imageSrc)

  const canvas = document.createElement('canvas')
  canvas.width = outputSize.width
  canvas.height = outputSize.height

  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  // Reamostragem de melhor qualidade quando o tamanho de saída difere do recorte
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'

  if (filter && filter !== 'none') {
    ctx.filter = filter
  }

  const sx = selection.x * naturalWidth
  const sy = selection.y * naturalHeight
  const sw = selection.width * naturalWidth
  const sh = selection.height * naturalHeight

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outputSize.width, outputSize.height)

  const isGif = filename.toLowerCase().endsWith('.gif')
  const mimeType = isGif ? 'image/png' : 'image/jpeg'
  const ext = isGif ? 'png' : 'jpg'
  const baseName = filename.replace(/\.[^.]+$/, '')

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((b) => resolve(b), mimeType, isGif ? undefined : 0.93)
  })
  if (!blob) return null

  return { blob, filename: `${baseName}-crop.${ext}` }
}

export async function saveCrop(
  imageSrc: string,
  selection: CropSelection,
  naturalWidth: number,
  naturalHeight: number,
  outputSize: MediaDimensions,
  filename: string,
  filter?: string,
): Promise<void> {
  const result = await renderCrop(imageSrc, selection, naturalWidth, naturalHeight, outputSize, filename, filter)
  if (result) downloadBlob(result.blob, result.filename)
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}
