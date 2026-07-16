import { buildFilter, DEFAULT_ADJUSTMENTS } from './buildFilter'

// Ajustes de imagem — string de filtro para ctx.filter

describe('buildFilter', () => {
  it('retorna none para os valores padrão', () => {
    expect(buildFilter(DEFAULT_ADJUSTMENTS)).toBe('none')
  })

  it('monta o filtro com os três ajustes', () => {
    expect(buildFilter({ brightness: 120, contrast: 90, saturation: 150 })).toBe(
      'brightness(120%) contrast(90%) saturate(150%)',
    )
  })

  it('inclui todos os valores mesmo quando só um muda', () => {
    expect(buildFilter({ ...DEFAULT_ADJUSTMENTS, brightness: 80 })).toBe(
      'brightness(80%) contrast(100%) saturate(100%)',
    )
  })
})
