import { getTextArtOutputSize } from './getTextArtOutputSize'

// T078 — getOutputSize para TextArt: original / 75/50/25% / 1080p / 720p / 480p (por altura)

describe('getTextArtOutputSize', () => {
  it('original retorna dimensões idênticas', () => {
    const out = getTextArtOutputSize(1920, 1080, 'original')
    expect(out).toEqual({ width: 1920, height: 1080 })
  })

  it('50% retorna metade das dimensões', () => {
    const out = getTextArtOutputSize(1920, 1080, '50%')
    expect(out).toEqual({ width: 960, height: 540 })
  })

  it('25% retorna um quarto das dimensões', () => {
    const out = getTextArtOutputSize(1920, 1080, '25%')
    expect(out).toEqual({ width: 480, height: 270 })
  })

  it('1080p resulta em altura 1080', () => {
    const out = getTextArtOutputSize(3840, 2160, '1080p')
    expect(out.height).toBe(1080)
    expect(out.width).toBe(1920) // mantém proporção 16:9
  })

  it('720p resulta em altura 720', () => {
    const out = getTextArtOutputSize(1920, 1080, '720p')
    expect(out.height).toBe(720)
    expect(out.width).toBe(1280)
  })

  it('480p resulta em altura 480', () => {
    const out = getTextArtOutputSize(1920, 1080, '480p')
    expect(out.height).toBe(480)
    expect(out.width).toBe(853) // round(480 * 1920/1080) = round(853.33)
  })

  it('75% retorna 75% das dimensões', () => {
    const out = getTextArtOutputSize(1920, 1080, '75%')
    expect(out.width).toBe(1440)
    expect(out.height).toBe(810)
  })
})
