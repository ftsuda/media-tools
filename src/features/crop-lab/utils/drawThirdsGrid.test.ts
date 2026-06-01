import { drawThirdsGrid } from './drawThirdsGrid'

// T048 — drawThirdsGrid: exatamente 4 linhas desenhadas sobre a seleção

function makeCtx() {
  const calls: { method: string; args: unknown[] }[] = []
  const ctx = new Proxy({} as CanvasRenderingContext2D, {
    get(_, prop) {
      if (prop === 'beginPath' || prop === 'stroke' || prop === 'moveTo' || prop === 'lineTo') {
        return (...args: unknown[]) => calls.push({ method: prop as string, args })
      }
      return () => {}
    },
    set() { return true },
  })
  return { ctx, calls }
}

describe('drawThirdsGrid', () => {
  const sel = { x: 0, y: 0, width: 0.9, height: 0.9 }
  const canvasSize = { width: 900, height: 900 }

  it('chama moveTo e lineTo exatamente 4 vezes cada', () => {
    const { ctx, calls } = makeCtx()
    drawThirdsGrid(ctx, sel, canvasSize)
    expect(calls.filter((c) => c.method === 'moveTo')).toHaveLength(4)
    expect(calls.filter((c) => c.method === 'lineTo')).toHaveLength(4)
  })

  it('desenha 2 linhas verticais e 2 horizontais', () => {
    const { ctx, calls } = makeCtx()
    drawThirdsGrid(ctx, sel, canvasSize)

    const moves = calls.filter((c) => c.method === 'moveTo').map((c) => c.args as [number, number])
    const lines = calls.filter((c) => c.method === 'lineTo').map((c) => c.args as [number, number])

    // Linhas verticais: x muda, y fixo (do topo ao fundo da seleção)
    const verticalMoves = moves.filter((_, i) => {
      return Math.abs((moves[i][1]) - (sel.y * canvasSize.height)) < 1
    })
    expect(verticalMoves).toHaveLength(2)

    // Linhas horizontais: y muda, x fixo
    const horizontalMoves = moves.filter((_, i) => {
      return Math.abs((moves[i][0]) - (sel.x * canvasSize.width)) < 1
    })
    expect(horizontalMoves).toHaveLength(2)

    // suppress unused warning
    void lines
  })

  it('posiciona linhas verticais em 1/3 e 2/3 da largura da seleção', () => {
    const { ctx, calls } = makeCtx()
    drawThirdsGrid(ctx, sel, canvasSize)

    const moves = calls.filter((c) => c.method === 'moveTo').map((c) => c.args as [number, number])
    const selLeft = sel.x * canvasSize.width
    const selW = sel.width * canvasSize.width

    const vertMoveXs = moves
      .filter((m) => Math.abs(m[1] - sel.y * canvasSize.height) < 1)
      .map((m) => m[0])

    expect(vertMoveXs).toContainEqual(expect.closeTo(selLeft + selW / 3, 1))
    expect(vertMoveXs).toContainEqual(expect.closeTo(selLeft + (2 * selW) / 3, 1))
  })
})
