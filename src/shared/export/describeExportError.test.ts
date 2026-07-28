import { describe, it, expect } from 'vitest'
import { describeExportError } from './describeExportError'
import { ExportError } from './types'

describe('describeExportError', () => {
  it('cancelamento não é apresentado como falha', () => {
    expect(describeExportError(new ExportError('Cancelado', 'abortado'))).toBe(
      'Exportação cancelada.',
    )
  })

  it('TrechoVazio usa a própria mensagem, que já orienta o usuário', () => {
    const error = new ExportError('TrechoVazio', 'Marque ao menos um trecho.')
    expect(describeExportError(error)).toBe('Marque ao menos um trecho.')
  })

  it('CodecNaoSuportado aponta o navegador como causa', () => {
    const text = describeExportError(new ExportError('CodecNaoSuportado', 'sem H.264 nem VP9'))
    expect(text).toContain('navegador')
    expect(text).toContain('sem H.264 nem VP9')
  })

  it('FonteIlegivel aponta o arquivo como causa', () => {
    const text = describeExportError(new ExportError('FonteIlegivel', 'contêiner corrompido'))
    expect(text).toContain('arquivo de origem')
    expect(text).toContain('contêiner corrompido')
  })

  it('erro inesperado não some: o detalhe técnico aparece', () => {
    expect(describeExportError(new Error('boom'))).toBe('A exportação falhou: boom')
    expect(describeExportError('quebrou')).toBe('A exportação falhou: quebrou')
  })
})
