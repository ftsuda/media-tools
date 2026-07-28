import { describe, it, expect, vi } from 'vitest'
import { createOverlayComposer } from './overlayComposer'
import { portraitSize, type BlurDrawable } from './drawBlurredBg'
import type { Canvas2DContext, TextOverlay } from '../../../types'
import type { DrawableFrame, FrameContext } from '../../../shared/export'

// T128 — compositor do TextArt: ordem das chamadas no ctx e, sobretudo, o
// tempo com que os overlays são desenhados (o da FONTE, não o de parede).

interface FakeCtx {
  calls: string[]
  ctx: Canvas2DContext
}

function fakeCtx(): FakeCtx {
  const calls: string[] = []
  const record = (name: string) => (...args: unknown[]) => {
    calls.push(`${name}(${args.map((a) => (typeof a === 'number' ? Math.round(a) : a)).join(',')})`)
  }
  const ctx = {
    calls,
    save: record('save'),
    restore: record('restore'),
    clearRect: record('clearRect'),
    fillRect: record('fillRect'),
    drawImage: record('drawImage'),
    translate: record('translate'),
    rotate: record('rotate'),
    scale: record('scale'),
    fillText: record('fillText'),
    strokeText: record('strokeText'),
    strokeRect: record('strokeRect'),
    setLineDash: record('setLineDash'),
    measureText: () => ({ width: 10 }),
    filter: 'none',
    font: '',
    textAlign: 'start',
    textBaseline: 'alphabetic',
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineJoin: 'miter',
    globalAlpha: 1,
    shadowColor: '',
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
  } as unknown as Canvas2DContext
  return { calls, ctx }
}

function fakeFrame(): { frame: DrawableFrame; draws: number[][] } {
  const draws: number[][] = []
  return {
    draws,
    frame: {
      timestamp: 0,
      duration: 0.04,
      displayWidth: 320,
      displayHeight: 180,
      draw: (_ctx, dx, dy, dw, dh) => {
        draws.push([dx, dy, dw ?? 0, dh ?? 0])
      },
      close: vi.fn(),
    },
  }
}

function textOverlay(overrides: Partial<TextOverlay> = {}): TextOverlay {
  return {
    id: 'o1',
    type: 'text',
    content: 'OVERLAY',
    x: 100,
    y: 50,
    rotation: 0,
    opacity: 1,
    fontSize: 40,
    fontFamily: 'Arial',
    color: '#000000',
    bold: false,
    italic: false,
    ...overrides,
  }
}

function context(ctx: Canvas2DContext, overrides: Partial<FrameContext> = {}): FrameContext {
  return {
    ctx,
    width: 320,
    height: 180,
    sourceTime: 0,
    outputTime: 0,
    frameIndex: 0,
    ...overrides,
  }
}

describe('createOverlayComposer', () => {
  it('limpa, desenha o quadro na resolução de saída e então os overlays', () => {
    const { calls, ctx } = fakeCtx()
    const { frame, draws } = fakeFrame()

    const composer = createOverlayComposer({ overlays: [textOverlay()] })
    composer(frame, context(ctx, { width: 640, height: 360 }))

    expect(draws).toEqual([[0, 0, 640, 360]])
    // O overlay vem depois do quadro: `translate` só acontece ao desenhá-lo
    const clearIdx = calls.findIndex((c) => c.startsWith('clearRect'))
    const textIdx = calls.findIndex((c) => c.startsWith('fillText'))
    expect(clearIdx).toBe(0)
    expect(textIdx).toBeGreaterThan(clearIdx)
    expect(calls.some((c) => c.startsWith('fillText(OVERLAY'))).toBe(true)
  })

  // T153 — a saída pode ter outra resolução que não a do canvas de edição, e as
  // coordenadas dos overlays são as dele
  it('escala os overlays quando a saída difere do espaço de edição', () => {
    const { calls, ctx } = fakeCtx()
    const { frame, draws } = fakeFrame()

    // O gravador arredonda os números; a escala precisa do valor cru
    const scaleArgs: number[][] = []
    ;(ctx as unknown as { scale: (x: number, y: number) => void }).scale = (x, y) => {
      scaleArgs.push([x, y])
      calls.push('scale')
    }

    const composer = createOverlayComposer({
      overlays: [textOverlay()],
      designSize: { width: 1920, height: 1080 },
    })
    composer(frame, context(ctx, { width: 960, height: 540 }))

    // O quadro continua cobrindo a saída inteira — ele não passa pela escala
    expect(draws).toEqual([[0, 0, 960, 540]])
    expect(scaleArgs).toEqual([[0.5, 0.5]])
    // A escala envolve só os overlays, e é desfeita depois
    const scaleIdx = calls.indexOf('scale')
    const textIdx = calls.findIndex((c) => c.startsWith('fillText(OVERLAY'))
    expect(scaleIdx).toBeLessThan(textIdx)
    const restoreIdxs = calls.flatMap((c, i) => (c.startsWith('restore') ? [i] : []))
    expect(restoreIdxs[restoreIdxs.length - 1]).toBeGreaterThan(textIdx)
  })

  it('saída na mesma resolução do espaço de edição não escala nada', () => {
    const { calls, ctx } = fakeCtx()
    const { frame } = fakeFrame()

    const composer = createOverlayComposer({
      overlays: [textOverlay()],
      designSize: { width: 320, height: 180 },
    })
    composer(frame, context(ctx, { width: 320, height: 180 }))

    expect(calls.some((c) => c.startsWith('scale'))).toBe(false)
  })

  it('sem espaço de edição declarado, a saída É o espaço — nenhuma escala', () => {
    const { calls, ctx } = fakeCtx()
    const { frame } = fakeFrame()

    const composer = createOverlayComposer({ overlays: [textOverlay()] })
    composer(frame, context(ctx, { width: 960, height: 540 }))

    expect(calls.some((c) => c.startsWith('scale'))).toBe(false)
  })

  it('desenha os overlays no tempo da FONTE, não no de saída', () => {
    const { ctx } = fakeCtx()
    const { frame } = fakeFrame()

    // fadeIn de 2 s a partir de 1 s da fonte: em 2 s da fonte, opacidade 0,5
    const overlay = textOverlay({
      animation: { enter: { type: 'fadeIn', startAt: 1, duration: 2 } },
    })
    const composer = createOverlayComposer({ overlays: [overlay] })

    // O quadro é o 0 da saída (outputTime 0) mas vem de 2 s da fonte
    composer(frame, context(ctx, { sourceTime: 2, outputTime: 0 }))
    expect(ctx.globalAlpha).toBeCloseTo(0.5, 6)

    composer(frame, context(ctx, { sourceTime: 0.5, outputTime: 10 }))
    expect(ctx.globalAlpha).toBe(0)
  })

  it('lê os overlays a cada quadro quando recebe uma função', () => {
    const { ctx } = fakeCtx()
    const { frame } = fakeFrame()
    let overlays: TextOverlay[] = []

    const composer = createOverlayComposer({ overlays: () => overlays })

    composer(frame, context(ctx))
    const before = (ctx as unknown as { calls: string[] }).calls.filter((c) =>
      c.startsWith('fillText'),
    ).length
    expect(before).toBe(0)

    overlays = [textOverlay()]
    composer(frame, context(ctx))
    const after = (ctx as unknown as { calls: string[] }).calls.filter((c) =>
      c.startsWith('fillText'),
    ).length
    expect(after).toBeGreaterThan(0)
  })

  it('no modo 9:16 borra o fundo, escurece e centraliza o quadro', () => {
    const { calls, ctx } = fakeCtx()
    const { frame, draws } = fakeFrame()

    const size = portraitSize(320, 180)
    const composer = createOverlayComposer({ overlays: [], blurredBgMode: true })
    composer(frame, context(ctx, { width: size.width, height: size.height }))

    expect(size).toEqual({ width: 180, height: 320 })
    // Duas passadas: fundo cobrindo o canvas e primeiro plano contido nele
    expect(draws).toHaveLength(2)
    const [bg, fg] = draws
    expect(bg![2]).toBeGreaterThanOrEqual(size.width)
    expect(bg![3]).toBeGreaterThanOrEqual(size.height)
    expect(fg![2]).toBeLessThanOrEqual(size.width)
    expect(fg![3]).toBeLessThanOrEqual(size.height)
    // O véu escuro entre as duas passadas
    expect(calls.some((c) => c.startsWith('fillRect(0,0,180,320)'))).toBe(true)
  })

  it('sem quadro nem fonte estática, limpa e desenha só os overlays', () => {
    const { calls, ctx } = fakeCtx()

    const composer = createOverlayComposer({ overlays: [textOverlay()] })
    composer(null, context(ctx))

    expect(calls[0]).toBe('clearRect(0,0,320,180)')
    expect(calls.some((c) => c.startsWith('drawImage'))).toBe(false)
    expect(calls.some((c) => c.startsWith('fillText(OVERLAY'))).toBe(true)
  })

  it('sem quadro, usa a fonte estática em todos os quadros (T129)', () => {
    const { ctx } = fakeCtx()
    const draws: number[][] = []
    const still: BlurDrawable = {
      width: 200,
      height: 100,
      draw: (_c, dx, dy, dw, dh) => {
        draws.push([dx, dy, dw, dh])
      },
    }

    const composer = createOverlayComposer({ overlays: [], still })
    composer(null, context(ctx, { width: 200, height: 100, frameIndex: 0 }))
    composer(null, context(ctx, { width: 200, height: 100, frameIndex: 1 }))

    expect(draws).toEqual([
      [0, 0, 200, 100],
      [0, 0, 200, 100],
    ])
  })
})
