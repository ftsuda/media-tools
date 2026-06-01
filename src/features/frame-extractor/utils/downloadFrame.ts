import { downloadBlob } from '../../../shared/utils/download'
import { formatTime } from '../../../shared/utils/formatTime'
import type { Frame } from '../../../types'
import type { ResolutionPreset } from '../../../shared/components/ResolutionPicker'

export async function downloadFrame(
  frame: Frame,
  resolution: ResolutionPreset,
): Promise<void> {
  const img = new Image()
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve()
    img.onerror = reject
    img.src = frame.dataUrl
  })

  let width = img.naturalWidth
  let height = img.naturalHeight

  if (resolution !== 'original') {
    const ratio = img.naturalHeight / img.naturalWidth
    width = resolution
    height = Math.round(resolution * ratio)
  }

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(img, 0, 0, width, height)

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('toBlob failed'))),
      'image/jpeg',
      0.92,
    )
  })

  const timestamp = formatTime(frame.time).replace(/[:.]/g, '-')
  downloadBlob(blob, `frame-${timestamp}.jpg`)
}
