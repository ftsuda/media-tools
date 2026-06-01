import { formatTime } from './formatTime'

describe('formatTime', () => {
  it('retorna 00:00.000 para 0 segundos', () => {
    expect(formatTime(0)).toBe('00:00.000')
  })

  it('retorna 01:01.500 para 61.5 segundos', () => {
    expect(formatTime(61.5)).toBe('01:01.500')
  })

  it('retorna 60:00.000 para 3600 segundos', () => {
    expect(formatTime(3600)).toBe('60:00.000')
  })

  it('formata milissegundos com 3 dígitos', () => {
    expect(formatTime(1.001)).toBe('00:01.001')
  })

  it('trunca (não arredonda) os ms excedentes', () => {
    expect(formatTime(1.9999)).toBe('00:01.999')
  })

  it('faz padding de minutos e segundos com dois dígitos', () => {
    expect(formatTime(5)).toBe('00:05.000')
  })
})
