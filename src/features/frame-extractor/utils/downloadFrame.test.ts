import { downloadFrame } from './downloadFrame'
import type { Frame } from '../../../types'

// T040 — downloadFrame: canvas off-screen → toBlob(jpeg 0.92) → download

vi.mock('../../../shared/utils/download', () => ({ downloadBlob: vi.fn() }))

const frame: Frame = {
  id: 'f1',
  time: 5,
  dataUrl: 'data:image/jpeg;base64,abc',
  source: 'auto',
}

// Mocked canvas that captures calls and dimensions (returned by reference so mutations are visible)
function makeMockCanvas() {
  const drawImage = vi.fn()
  const toBlob = vi.fn((cb: BlobCallback) => cb(new Blob(['x'], { type: 'image/jpeg' })))
  const getContext = vi.fn(() => ({ drawImage }))
  const canvas = { width: 0, height: 0, getContext, toBlob } as unknown as HTMLCanvasElement
  return { canvas, drawImage, toBlob, getContext }
}

// Helper to mock Image with given dimensions and auto-fire onload
function patchImage(naturalWidth: number, naturalHeight: number) {
  const OriginalImage = globalThis.Image
  const MockImage = vi.fn().mockImplementation(function () {
    const img: Partial<HTMLImageElement> & { _src?: string } = {
      naturalWidth,
      naturalHeight,
      onload: null,
      onerror: null,
    }
    Object.defineProperty(img, 'src', {
      set(v: string) {
        img._src = v
        // fire onload async
        setTimeout(() => (img.onload as unknown as (() => void) | null)?.(), 0)
      },
      get() { return img._src ?? '' },
    })
    return img
  })
  globalThis.Image = MockImage as unknown as typeof Image
  return () => { globalThis.Image = OriginalImage }
}

describe('downloadFrame', () => {
  it('chama toBlob com image/jpeg e qualidade 0.92', async () => {
    const restore = patchImage(1280, 720)
    const { canvas, toBlob } = makeMockCanvas()
    const originalCreate = document.createElement.bind(document)
    const spy = vi.spyOn(document, 'createElement').mockImplementation((tag) => {
      if (tag === 'canvas') return canvas
      return originalCreate(tag as keyof HTMLElementTagNameMap)
    })

    await downloadFrame(frame, 'original')

    expect(toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/jpeg', 0.92)

    spy.mockRestore()
    restore()
  })

  it('usa dimensões originais quando preset=original', async () => {
    const restore = patchImage(1280, 720)
    const { canvas } = makeMockCanvas()
    const originalCreate = document.createElement.bind(document)
    const spy = vi.spyOn(document, 'createElement').mockImplementation((tag) => {
      if (tag === 'canvas') return canvas
      return originalCreate(tag as keyof HTMLElementTagNameMap)
    })

    await downloadFrame(frame, 'original')

    expect(canvas.width).toBe(1280)
    expect(canvas.height).toBe(720)

    spy.mockRestore()
    restore()
  })

  it('escala a largura quando preset é número', async () => {
    const restore = patchImage(1280, 720)
    const { canvas } = makeMockCanvas()
    const originalCreate = document.createElement.bind(document)
    const spy = vi.spyOn(document, 'createElement').mockImplementation((tag) => {
      if (tag === 'canvas') return canvas
      return originalCreate(tag as keyof HTMLElementTagNameMap)
    })

    await downloadFrame(frame, 640)

    // 640 × (720/1280) = 360
    expect(canvas.width).toBe(640)
    expect(canvas.height).toBe(360)

    spy.mockRestore()
    restore()
  })
})
