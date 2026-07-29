import { renderStoryboard, downloadStoryboard } from './buildStoryboard'

vi.mock('../../../shared/utils/download', () => ({ downloadBlob: vi.fn() }))

function patchImages(sizes: Array<{ w: number; h: number }>) {
  const OriginalImage = globalThis.Image
  let i = 0
  globalThis.Image = vi.fn().mockImplementation(function () {
    const size = sizes[i] ?? sizes[sizes.length - 1]!
    i++
    const img: Partial<HTMLImageElement> & { _src?: string } = {
      naturalWidth: size.w,
      naturalHeight: size.h,
      onload: null,
      onerror: null,
    }
    Object.defineProperty(img, 'src', {
      set(v: string) {
        img._src = v
        setTimeout(() => (img.onload as unknown as (() => void) | null)?.(), 0)
      },
      get() { return img._src ?? '' },
    })
    return img
  }) as unknown as typeof Image
  return () => { globalThis.Image = OriginalImage }
}

function makeMockCanvas() {
  const drawImage = vi.fn()
  const fillRect = vi.fn()
  const fillText = vi.fn()
  const toBlob = vi.fn((cb: BlobCallback, _mime: string) =>
    cb(new Blob(['x'], { type: 'image/jpeg' })),
  )
  const ctx = { drawImage, fillRect, fillText } as unknown as CanvasRenderingContext2D
  const getContext = vi.fn(() => ctx)
  const canvas = { width: 0, height: 0, getContext, toBlob } as unknown as HTMLCanvasElement
  return { canvas, ctx, drawImage, fillText, toBlob }
}

function mockCanvasCreation(canvas: HTMLCanvasElement) {
  const originalCreate = document.createElement.bind(document)
  return vi.spyOn(document, 'createElement').mockImplementation((tag) => {
    if (tag === 'canvas') return canvas
    return originalCreate(tag as keyof HTMLElementTagNameMap)
  })
}

function makeSources(n: number) {
  return Array.from({ length: n }, () => ({ blob: new Blob(['x'], { type: 'image/jpeg' }) }))
}

describe('renderStoryboard', () => {
  it('retorna null quando não há fontes', async () => {
    const result = await renderStoryboard([])
    expect(result).toBeNull()
  })

  it('desenha uma imagem por fonte no canvas', async () => {
    const restore = patchImages([{ w: 1000, h: 800 }, { w: 1000, h: 800 }, { w: 1000, h: 800 }])
    const { canvas, drawImage } = makeMockCanvas()
    const spy = mockCanvasCreation(canvas)

    await renderStoryboard(makeSources(3))

    expect(drawImage).toHaveBeenCalledTimes(3)
    spy.mockRestore()
    restore()
  })

  it('usa até 4 colunas, quebrando em novas linhas', async () => {
    const restore = patchImages([{ w: 1000, h: 800 }])
    const { canvas } = makeMockCanvas()
    const spy = mockCanvasCreation(canvas)

    // 5 imagens => 4 colunas, 2 linhas
    await renderStoryboard(makeSources(5))

    // largura: 4 * 360 + 5 * 12 = 1500; altura (aspecto 1.25 => tile 288): 2*288 + 3*12 = 612
    expect(canvas.width).toBe(1500)
    expect(canvas.height).toBe(612)
    spy.mockRestore()
    restore()
  })

  it('numera cada painel', async () => {
    const restore = patchImages([{ w: 1000, h: 800 }, { w: 1000, h: 800 }])
    const { canvas, fillText } = makeMockCanvas()
    const spy = mockCanvasCreation(canvas)

    await renderStoryboard(makeSources(2))

    expect(fillText).toHaveBeenCalledWith('1', expect.any(Number), expect.any(Number))
    expect(fillText).toHaveBeenCalledWith('2', expect.any(Number), expect.any(Number))
    spy.mockRestore()
    restore()
  })

  it('chama toBlob com image/jpeg e qualidade 0.92', async () => {
    const restore = patchImages([{ w: 1000, h: 800 }])
    const { canvas, toBlob } = makeMockCanvas()
    const spy = mockCanvasCreation(canvas)

    await renderStoryboard(makeSources(1))

    expect(toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/jpeg', 0.92)
    spy.mockRestore()
    restore()
  })
})

describe('downloadStoryboard', () => {
  it('não baixa nada quando não há fontes', async () => {
    const { downloadBlob } = await import('../../../shared/utils/download')
    await downloadStoryboard([])
    expect(downloadBlob).not.toHaveBeenCalled()
  })

  it('baixa o blob combinado com o nome padrão', async () => {
    const { downloadBlob } = await import('../../../shared/utils/download')
    const restore = patchImages([{ w: 1000, h: 800 }])
    const { canvas } = makeMockCanvas()
    const spy = mockCanvasCreation(canvas)

    await downloadStoryboard(makeSources(1))

    expect(downloadBlob).toHaveBeenCalledWith(expect.any(Blob), 'storyboard.jpg')
    spy.mockRestore()
    restore()
  })
})
