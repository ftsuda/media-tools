import { saveFrame } from './saveFrame'

// T079 — saveFrame: exporta PNG ou JPEG do canvas (overlays sem handle ao exportar)

vi.mock('../../../shared/utils/download', () => ({ downloadBlob: vi.fn() }))

function makeMockCanvas(toBlob: (cb: BlobCallback, mime: string, quality?: number) => void) {
  return { current: { toBlob } as unknown as HTMLCanvasElement }
}

describe('saveFrame', () => {
  it('chama toBlob com image/png para formato png', async () => {
    const toBlob = vi.fn((cb: BlobCallback) => cb(new Blob(['x'], { type: 'image/png' })))
    const canvasRef = makeMockCanvas(toBlob)
    await saveFrame(canvasRef, 'photo.jpg', 'png')
    expect(toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/png', undefined)
  })

  it('chama toBlob com image/jpeg e qualidade 0.92 para formato jpeg', async () => {
    const toBlob = vi.fn((cb: BlobCallback) => cb(new Blob(['x'], { type: 'image/jpeg' })))
    const canvasRef = makeMockCanvas(toBlob)
    await saveFrame(canvasRef, 'photo.jpg', 'jpeg')
    expect(toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/jpeg', 0.92)
  })

  it('não chama toBlob quando canvasRef.current é null', async () => {
    const canvasRef = { current: null }
    await expect(saveFrame(canvasRef, 'photo.jpg', 'png')).resolves.not.toThrow()
  })
})
