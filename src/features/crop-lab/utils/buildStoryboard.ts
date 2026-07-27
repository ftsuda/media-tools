import { downloadBlob } from '../../../shared/utils/download'

const TILE_WIDTH = 360
const MAX_COLUMNS = 4
const GAP = 12
const BG_COLOR = '#1a1a1a'
const LABEL_COLOR = '#ffffff'

export interface StoryboardSource {
  blob: Blob
}

/**
 * Monta um único canvas em grade (até 4 colunas) com uma imagem por
 * célula, mantendo a proporção original de cada recorte ("contain",
 * com barras quando necessário) e numerando os painéis — como um
 * storyboard. Devolve o Blob combinado (JPEG) ou null se não houver
 * fontes ou o canvas não puder ser criado.
 */
export async function renderStoryboard(sources: StoryboardSource[]): Promise<Blob | null> {
  if (sources.length === 0) return null

  const images = await Promise.all(sources.map((s) => loadImageFromBlob(s.blob)))
  const columns = Math.min(MAX_COLUMNS, images.length)
  const rows = Math.ceil(images.length / columns)

  const avgAspect =
    images.reduce((sum, img) => sum + img.naturalWidth / img.naturalHeight, 0) / images.length
  const tileHeight = Math.round(TILE_WIDTH / avgAspect)

  const canvasWidth = columns * TILE_WIDTH + (columns + 1) * GAP
  const canvasHeight = rows * tileHeight + (rows + 1) * GAP

  const canvas = document.createElement('canvas')
  canvas.width = canvasWidth
  canvas.height = canvasHeight

  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.fillStyle = BG_COLOR
  ctx.fillRect(0, 0, canvasWidth, canvasHeight)

  images.forEach((img, i) => {
    const col = i % columns
    const row = Math.floor(i / columns)
    const tileX = GAP + col * (TILE_WIDTH + GAP)
    const tileY = GAP + row * (tileHeight + GAP)

    // Encaixe "contain": mostra o recorte inteiro, com barras se a proporção divergir
    const scale = Math.min(TILE_WIDTH / img.naturalWidth, tileHeight / img.naturalHeight)
    const drawW = img.naturalWidth * scale
    const drawH = img.naturalHeight * scale
    const drawX = tileX + (TILE_WIDTH - drawW) / 2
    const drawY = tileY + (tileHeight - drawH) / 2

    ctx.drawImage(img, drawX, drawY, drawW, drawH)

    ctx.fillStyle = LABEL_COLOR
    ctx.font = 'bold 16px sans-serif'
    ctx.fillText(String(i + 1), tileX + 6, tileY + 20)
  })

  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.92))
}

export async function downloadStoryboard(
  sources: StoryboardSource[],
  filename = 'storyboard.jpg',
): Promise<void> {
  const blob = await renderStoryboard(sources)
  if (blob) downloadBlob(blob, filename)
}

function loadImageFromBlob(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = (err) => {
      URL.revokeObjectURL(url)
      reject(err instanceof Event ? new Error('Falha ao carregar imagem do storyboard') : err)
    }
    img.src = url
  })
}
