import { getOutputSize } from './getOutputSize'

describe('getOutputSize', () => {
  const hd = { width: 1920, height: 1080 }

  it("retorna dimensões originais para preset 'original'", () => {
    expect(getOutputSize(hd, 'original')).toEqual({ width: 1920, height: 1080 })
  })

  it('aplica escala 50% preservando proporção', () => {
    expect(getOutputSize(hd, { scale: 0.5 })).toEqual({ width: 960, height: 540 })
  })

  it('aplica escala 25% preservando proporção', () => {
    expect(getOutputSize(hd, { scale: 0.25 })).toEqual({ width: 480, height: 270 })
  })

  it('redimensiona por largura preservando proporção', () => {
    expect(getOutputSize(hd, { width: 1280 })).toEqual({ width: 1280, height: 720 })
  })

  it('redimensiona por largura pequena preservando proporção', () => {
    expect(getOutputSize(hd, { width: 320 })).toEqual({ width: 320, height: 180 })
  })

  it('redimensiona por altura preservando proporção', () => {
    expect(getOutputSize(hd, { height: 720 })).toEqual({ width: 1280, height: 720 })
  })

  it('redimensiona por altura 480p preservando proporção', () => {
    expect(getOutputSize(hd, { height: 480 })).toEqual({ width: 853, height: 480 })
  })

  it('arredonda para inteiros', () => {
    const odd = { width: 1000, height: 333 }
    const result = getOutputSize(odd, { width: 500 })
    expect(result.width).toBe(500)
    expect(result.height).toBe(167)
  })

  it('preserva inalterado ao retornar original', () => {
    const dims = { width: 800, height: 600 }
    const result = getOutputSize(dims, 'original')
    expect(result).not.toBe(dims)
    expect(result).toEqual(dims)
  })
})
