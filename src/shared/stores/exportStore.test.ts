import { describe, it, expect, beforeEach } from 'vitest'
import { useExportStore, isExporting } from './exportStore'

describe('exportStore (T132)', () => {
  beforeEach(() => {
    useExportStore.getState().reset()
  })

  it('começa ocioso, sem progresso e sem erro', () => {
    const s = useExportStore.getState()
    expect(s.status).toBe('idle')
    expect(s.progress).toBe(0)
    expect(s.error).toBeNull()
  })

  it('start zera o progresso e limpa o erro anterior', () => {
    useExportStore.getState().fail('falhou')
    useExportStore.getState().setProgress(0.5)

    useExportStore.getState().start()

    const s = useExportStore.getState()
    expect(s.status).toBe('exporting')
    expect(s.progress).toBe(0)
    expect(s.error).toBeNull()
  })

  it('limita o progresso a [0, 1]', () => {
    useExportStore.getState().setProgress(-0.2)
    expect(useExportStore.getState().progress).toBe(0)

    useExportStore.getState().setProgress(3)
    expect(useExportStore.getState().progress).toBe(1)
  })

  it('finish volta a ocioso com o progresso completo', () => {
    useExportStore.getState().start()
    useExportStore.getState().finish()

    const s = useExportStore.getState()
    expect(s.status).toBe('idle')
    expect(s.progress).toBe(1)
  })

  it('fail guarda a mensagem exibível', () => {
    useExportStore.getState().start()
    useExportStore.getState().fail('Codec não suportado')

    const s = useExportStore.getState()
    expect(s.status).toBe('error')
    expect(s.error).toBe('Codec não suportado')
  })

  it('isExporting só é verdadeiro durante a exportação', () => {
    expect(isExporting(useExportStore.getState())).toBe(false)
    useExportStore.getState().start()
    expect(isExporting(useExportStore.getState())).toBe(true)
    useExportStore.getState().fail('x')
    expect(isExporting(useExportStore.getState())).toBe(false)
  })
})
