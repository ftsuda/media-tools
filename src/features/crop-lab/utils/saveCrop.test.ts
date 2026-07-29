import { saveCrop } from './saveCrop'

// T053 — saveCrop: toBlob com qualidade 0.93; GIF → PNG

vi.mock('../../../shared/utils/download', () => ({ downloadBlob: vi.fn() }))

function patchImage(naturalWidth: number, naturalHeight: number) {
  const OriginalImage = globalThis.Image
  globalThis.Image = vi.fn().mockImplementation(function () {
    const img: Partial<HTMLImageElement> & { _src?: string } = {
      naturalWidth,
      naturalHeight,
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
  const toBlob = vi.fn((cb: BlobCallback, _mime: string) =>
    cb(new Blob(['x'], { type: 'image/jpeg' })),
  )
  const ctx = { drawImage } as unknown as CanvasRenderingContext2D
  const getContext = vi.fn(() => ctx)
  const canvas = { width: 0, height: 0, getContext, toBlob } as unknown as HTMLCanvasElement
  return { canvas, ctx, drawImage, toBlob }
}

describe('saveCrop', () => {
  it('chama toBlob com image/jpeg e qualidade 0.93', async () => {
    const restore = patchImage(1000, 1000)
    const { canvas, toBlob } = makeMockCanvas()
    const originalCreate = document.createElement.bind(document)
    const spy = vi.spyOn(document, 'createElement').mockImplementation((tag) => {
      if (tag === 'canvas') return canvas
      return originalCreate(tag as keyof HTMLElementTagNameMap)
    })

    await saveCrop(
      'data:image/jpeg;base64,abc',
      { x: 0.1, y: 0.1, width: 0.5, height: 0.5 },
      1000, 1000,
      { width: 500, height: 500 },
      'photo.jpg',
    )

    expect(toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/jpeg', 0.93)
    spy.mockRestore()
    restore()
  })

  it('usa reamostragem de alta qualidade no redimensionamento', async () => {
    const restore = patchImage(1000, 1000)
    const { canvas, ctx } = makeMockCanvas()
    const originalCreate = document.createElement.bind(document)
    const spy = vi.spyOn(document, 'createElement').mockImplementation((tag) => {
      if (tag === 'canvas') return canvas
      return originalCreate(tag as keyof HTMLElementTagNameMap)
    })

    await saveCrop(
      'data:image/jpeg;base64,abc',
      { x: 0, y: 0, width: 0.5, height: 0.5 },
      1000, 1000,
      { width: 1000, height: 1000 },
      'photo.jpg',
    )

    expect(ctx.imageSmoothingEnabled).toBe(true)
    expect(ctx.imageSmoothingQuality).toBe('high')
    spy.mockRestore()
    restore()
  })

  it('define canvas com dimensões de saída corretas', async () => {
    const restore = patchImage(1000, 800)
    const { canvas } = makeMockCanvas()
    const originalCreate = document.createElement.bind(document)
    const spy = vi.spyOn(document, 'createElement').mockImplementation((tag) => {
      if (tag === 'canvas') return canvas
      return originalCreate(tag as keyof HTMLElementTagNameMap)
    })

    await saveCrop(
      'data:image/jpeg;base64,abc',
      { x: 0, y: 0, width: 1, height: 1 },
      1000, 800,
      { width: 640, height: 480 },
      'photo.jpg',
    )

    expect(canvas.width).toBe(640)
    expect(canvas.height).toBe(480)
    spy.mockRestore()
    restore()
  })

  it('usa image/png para arquivos GIF', async () => {
    const restore = patchImage(200, 200)
    const { canvas, toBlob } = makeMockCanvas()
    const originalCreate = document.createElement.bind(document)
    const spy = vi.spyOn(document, 'createElement').mockImplementation((tag) => {
      if (tag === 'canvas') return canvas
      return originalCreate(tag as keyof HTMLElementTagNameMap)
    })

    await saveCrop(
      'data:image/gif;base64,abc',
      { x: 0, y: 0, width: 1, height: 1 },
      200, 200,
      { width: 200, height: 200 },
      'animation.gif',
    )

    expect(toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/png', undefined)
    spy.mockRestore()
    restore()
  })
})
