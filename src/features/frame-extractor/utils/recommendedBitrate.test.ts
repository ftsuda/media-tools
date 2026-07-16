import { recommendedBitrate } from './recommendedBitrate'

// Bitrate automático por resolução de saída

describe('recommendedBitrate', () => {
  it('recomenda por faixa de altura', () => {
    expect(recommendedBitrate(360)).toBe(3)
    expect(recommendedBitrate(480)).toBe(4)
    expect(recommendedBitrate(720)).toBe(8)
    expect(recommendedBitrate(1080)).toBe(12)
    expect(recommendedBitrate(1440)).toBe(16)
  })

  it('alturas intermediárias caem na faixa superior', () => {
    expect(recommendedBitrate(600)).toBe(8)
    expect(recommendedBitrate(900)).toBe(12)
  })

  it('altura desconhecida (0) usa o padrão de 5 Mbps', () => {
    expect(recommendedBitrate(0)).toBe(5)
    expect(recommendedBitrate(-1)).toBe(5)
  })
})
