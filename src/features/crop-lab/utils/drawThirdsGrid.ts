import type { CropSelection } from '../../../types'

interface CanvasSize { width: number; height: number }

export function drawThirdsGrid(
  ctx: CanvasRenderingContext2D,
  sel: CropSelection,
  canvasSize: CanvasSize,
): void {
  const left = sel.x * canvasSize.width
  const top = sel.y * canvasSize.height
  const right = (sel.x + sel.width) * canvasSize.width
  const bottom = (sel.y + sel.height) * canvasSize.height
  const w = sel.width * canvasSize.width
  const h = sel.height * canvasSize.height

  ctx.beginPath()

  // 2 vertical lines at 1/3 and 2/3
  ctx.moveTo(left + w / 3, top)
  ctx.lineTo(left + w / 3, bottom)
  ctx.moveTo(left + (2 * w) / 3, top)
  ctx.lineTo(left + (2 * w) / 3, bottom)

  // 2 horizontal lines at 1/3 and 2/3
  ctx.moveTo(left, top + h / 3)
  ctx.lineTo(right, top + h / 3)
  ctx.moveTo(left, top + (2 * h) / 3)
  ctx.lineTo(right, top + (2 * h) / 3)

  ctx.stroke()
}
