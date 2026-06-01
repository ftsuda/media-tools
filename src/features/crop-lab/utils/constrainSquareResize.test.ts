import { constrainSquareResize } from './constrainSquareResize'

// T047 — constrainSquareResize: âncora fixa no canto oposto; w === h após constrain

describe('constrainSquareResize', () => {
  it('retorna w === h', () => {
    const result = constrainSquareResize(
      { x: 0.1, y: 0.1, width: 0.5, height: 0.3 },
      4, // bottom-right handle
      1,  // dispRatio
    )
    expect(result.width).toBeCloseTo(result.height, 5)
  })

  it('âncora top-left mantém x e y ao arrastar bottom-right', () => {
    const original = { x: 0.1, y: 0.1, width: 0.5, height: 0.5 }
    const result = constrainSquareResize(original, 4, 1) // handle 4 = BR
    expect(result.x).toBeCloseTo(0.1, 5)
    expect(result.y).toBeCloseTo(0.1, 5)
  })

  it('âncora top-right mantém x+w e y ao arrastar bottom-left (handle 6)', () => {
    const original = { x: 0.1, y: 0.1, width: 0.4, height: 0.3 }
    const result = constrainSquareResize(original, 6, 1)
    const origRight = original.x + original.width
    expect(result.x + result.width).toBeCloseTo(origRight, 5)
    expect(result.y).toBeCloseTo(original.y, 5)
    expect(result.width).toBeCloseTo(result.height, 5)
  })

  it('âncora bottom-left mantém x e y+h ao arrastar top-right (handle 2)', () => {
    const original = { x: 0.2, y: 0.2, width: 0.4, height: 0.3 }
    const result = constrainSquareResize(original, 2, 1)
    const origBottom = original.y + original.height
    expect(result.x).toBeCloseTo(original.x, 5)
    expect(result.y + result.height).toBeCloseTo(origBottom, 5)
    expect(result.width).toBeCloseTo(result.height, 5)
  })

  it('usa a menor dimensão para garantir quadrado', () => {
    const original = { x: 0.1, y: 0.1, width: 0.6, height: 0.2 }
    const result = constrainSquareResize(original, 4, 1)
    const minDim = Math.min(original.width, original.height)
    expect(result.width).toBeCloseTo(minDim, 5)
    expect(result.height).toBeCloseTo(minDim, 5)
  })
})
