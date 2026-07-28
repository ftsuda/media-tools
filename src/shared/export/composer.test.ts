import { describe, it, expect, vi } from 'vitest'
import { passthroughComposer, resolveOutputSize, evenDimension } from './composer'
import type { DrawableFrame, FrameContext } from './composer'

function fakeContext(width = 320, height = 180) {
  const ctx = {
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    fillStyle: '',
  } as unknown as CanvasRenderingContext2D
  const context: FrameContext = {
    ctx,
    width,
    height,
    sourceTime: 1,
    outputTime: 0,
    frameIndex: 0,
  }
  return { ctx, context }
}

function fakeFrame(displayWidth = 640, displayHeight = 360): DrawableFrame {
  return {
    timestamp: 1,
    duration: 0.04,
    displayWidth,
    displayHeight,
    draw: vi.fn(),
    close: vi.fn(),
  }
}

describe('evenDimension', () => {
  it('arredonda para o par mais próximo, empate para cima', () => {
    expect(evenDimension(100)).toBe(100)
    expect(evenDimension(102.4)).toBe(102)
    // 101 está à mesma distância de 100 e de 102; o desempate sobe
    expect(evenDimension(101)).toBe(102)
    expect(evenDimension(103)).toBe(104)
  })

  it('nunca desce abaixo de 2 — encoder não aceita dimensão zero', () => {
    expect(evenDimension(0)).toBe(2)
    expect(evenDimension(1)).toBe(2)
    expect(evenDimension(-5)).toBe(2)
  })
})

describe('resolveOutputSize', () => {
  it('sem altura alvo, devolve a resolução nativa (sem piso de 240 px — D12)', () => {
    expect(resolveOutputSize({ width: 100, height: 100 }, null)).toEqual({
      width: 100,
      height: 100,
    })
  })

  it('escala pela altura alvo preservando a proporção', () => {
    expect(resolveOutputSize({ width: 1920, height: 1080 }, 720)).toEqual({
      width: 1280,
      height: 720,
    })
  })

  it('força dimensões pares', () => {
    const size = resolveOutputSize({ width: 101, height: 101 }, null)
    expect(size.width % 2).toBe(0)
    expect(size.height % 2).toBe(0)
  })

  it('não amplia vídeos pequenos por conta própria (D12)', () => {
    expect(resolveOutputSize({ width: 320, height: 180 }, null)).toEqual({
      width: 320,
      height: 180,
    })
  })
})

describe('passthroughComposer', () => {
  it('desenha o quadro ocupando todo o canvas de saída', () => {
    const { ctx, context } = fakeContext(320, 180)
    const frame = fakeFrame()

    passthroughComposer(frame, context)

    expect(frame.draw).toHaveBeenCalledWith(ctx, 0, 0, 320, 180)
  })

  it('usa as dimensões do contexto, não as do quadro de origem', () => {
    const { ctx, context } = fakeContext(640, 360)
    const frame = fakeFrame(1920, 1080)

    passthroughComposer(frame, context)

    expect(frame.draw).toHaveBeenCalledWith(ctx, 0, 0, 640, 360)
  })

  // Este teste afirmava o contrário — que sem quadro o canvas era limpo, "em
  // vez de repetir lixo". A premissa estava errada nos dois lados: o que se
  // repete é o último quadro real, não lixo, e um canvas limpo é transparente,
  // que o codificador grava como PRETO. Era a origem da tela preta nos
  // segundos finais de trechos que passavam do fim do vídeo.
  it('sem quadro, deixa o canvas como está — limpar produziria preto', () => {
    const { ctx, context } = fakeContext(320, 180)

    passthroughComposer(null, context)

    expect(ctx.clearRect).not.toHaveBeenCalled()
  })

  it('não fecha o quadro: quem decodificou é quem libera (T119)', () => {
    const { context } = fakeContext()
    const frame = fakeFrame()

    passthroughComposer(frame, context)

    expect(frame.close).not.toHaveBeenCalled()
  })
})
