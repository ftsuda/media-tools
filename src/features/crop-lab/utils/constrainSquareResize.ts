import type { CropSelection } from '../../../types'

// Handle indices: 0=TL, 1=TC, 2=TR, 3=ML, 4=BR, 5=BC, 6=BL, 7=MR
// Anchor is the opposite corner/edge from the dragged handle
export function constrainSquareResize(
  sel: CropSelection,
  handleIndex: number,
  _dispRatio: number,
): CropSelection {
  const { x, y, width, height } = sel
  const side = Math.min(width, height)
  const right = x + width
  const bottom = y + height

  switch (handleIndex) {
    case 0: // TL → anchor BR
      return { x: right - side, y: bottom - side, width: side, height: side }
    case 2: // TR → anchor BL
      return { x, y: bottom - side, width: side, height: side }
    case 4: // BR → anchor TL
      return { x, y, width: side, height: side }
    case 6: // BL → anchor TR
      return { x: right - side, y, width: side, height: side }
    case 1: // TC → anchor bottom center; constrain by width
      return { x: x + (width - side) / 2, y: bottom - side, width: side, height: side }
    case 5: // BC → anchor top center
      return { x: x + (width - side) / 2, y, width: side, height: side }
    case 3: // ML → anchor right edge
      return { x: right - side, y: y + (height - side) / 2, width: side, height: side }
    case 7: // MR → anchor left edge
      return { x, y: y + (height - side) / 2, width: side, height: side }
    default:
      return sel
  }
}
