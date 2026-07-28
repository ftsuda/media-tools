import { describe, it, expect, afterEach, vi } from 'vitest'
import { StrictMode } from 'react'
import { renderHook, waitFor } from '@testing-library/react'
import { useExportSupport } from './useExportSupport'
import type { ExportSupport } from './checkExportSupport'

// T146 — o hook que liga a guarda da FASE 11 à interface (DT-021).

const file = new Blob(['x'], { type: 'video/mp4' })

function withCodecs(enabled: boolean) {
  const globals = globalThis as unknown as Record<string, unknown>
  if (enabled) {
    globals['VideoDecoder'] = class {}
    globals['VideoEncoder'] = class {}
  } else {
    delete globals['VideoDecoder']
    delete globals['VideoEncoder']
  }
}

afterEach(() => {
  withCodecs(false)
})

const accepted: ExportSupport = {
  supported: true,
  info: { width: 320, height: 180, fps: 25, duration: 4, hasAudio: true },
}

const refused: ExportSupport = {
  supported: false,
  code: 'CodecNaoSuportado',
  reason: 'Codec de vídeo não suportado: av1',
}

describe('useExportSupport', () => {
  it('não bloqueia enquanto a verificação corre', () => {
    const check = vi.fn(() => new Promise<ExportSupport>(() => {}))
    const { result } = renderHook(() => useExportSupport(file, check))

    expect(result.current.checking).toBe(true)
    expect(result.current.supported).toBe(true)
    expect(result.current.reason).toBeNull()
  })

  it('fonte aceita: sem motivo e com os dados da fonte', async () => {
    const check = vi.fn(async () => accepted)
    const { result } = renderHook(() => useExportSupport(file, check))

    await waitFor(() => expect(result.current.checking).toBe(false))
    expect(result.current.supported).toBe(true)
    expect(result.current.reason).toBeNull()
    expect(result.current.info).toMatchObject({ width: 320, fps: 25 })
  })

  it('codec não suportado é recusa definitiva: bloqueia', async () => {
    const check = vi.fn(async () => refused)
    const { result } = renderHook(() => useExportSupport(file, check))

    await waitFor(() => expect(result.current.supported).toBe(false))
    expect(result.current.reason).toBe('Codec de vídeo não suportado: av1')
    expect(result.current.info).toBeNull()
  })

  // Uma leitura que falha por algo passageiro não pode bloquear a exportação
  // para sempre: a verificação roda uma vez por arquivo e nunca reteta.
  it('fonte ilegível avisa, mas não bloqueia — dá para tentar mesmo assim', async () => {
    const check = vi.fn(async (): Promise<ExportSupport> => ({
      supported: false,
      code: 'FonteIlegivel',
      reason: 'Não foi possível ler o arquivo de vídeo: formato irreconhecível',
    }))
    const { result } = renderHook(() => useExportSupport(file, check))

    await waitFor(() => expect(result.current.checking).toBe(false))
    expect(result.current.reason).toMatch(/não foi possível ler/i)
    expect(result.current.supported).toBe(true)
  })

  it('verifica uma vez por arquivo, e de novo quando o arquivo troca', async () => {
    const check = vi.fn(async () => accepted)
    const { result, rerender } = renderHook(({ f }) => useExportSupport(f, check), {
      initialProps: { f: file },
    })

    await waitFor(() => expect(result.current.checking).toBe(false))
    rerender({ f: file })
    expect(check).toHaveBeenCalledTimes(1)

    rerender({ f: new Blob(['y'], { type: 'video/mp4' }) })
    await waitFor(() => expect(check).toHaveBeenCalledTimes(2))
  })

  it('resposta de um arquivo já trocado não vale mais', async () => {
    let resolveFirst: (support: ExportSupport) => void = () => {}
    const check = vi.fn((target: Blob) =>
      target === file
        ? new Promise<ExportSupport>((resolve) => {
            resolveFirst = resolve
          })
        : Promise.resolve(accepted),
    )

    const { result, rerender } = renderHook(({ f }) => useExportSupport(f, check), {
      initialProps: { f: file },
    })

    rerender({ f: new Blob(['y'], { type: 'video/mp4' }) })
    await waitFor(() => expect(result.current.checking).toBe(false))

    resolveFirst(refused)
    await waitFor(() => expect(result.current.supported).toBe(true))
  })

  it('sem arquivo verifica só o codificador — é a imagem estática (T129a)', async () => {
    withCodecs(true)
    const check = vi.fn(async () => refused)
    const { result } = renderHook(() => useExportSupport(null, check))

    await waitFor(() => expect(result.current.checking).toBe(false))
    expect(check).not.toHaveBeenCalled()
    expect(result.current.supported).toBe(true)
  })

  it('sem arquivo e sem WebCodecs recusa mesmo assim', async () => {
    withCodecs(false)
    const { result } = renderHook(() => useExportSupport(null))

    await waitFor(() => expect(result.current.supported).toBe(false))
    expect(result.current.reason).toMatch(/WebCodecs/i)
  })

  // O app roda em StrictMode: o efeito monta, desmonta e monta de novo. Sem
  // deduplicação seriam dois `Input` do mediabunny sobre o mesmo arquivo ao
  // mesmo tempo — trabalho dobrado e uma corrida sobre a mesma fonte
  it('StrictMode não abre o arquivo duas vezes', async () => {
    const check = vi.fn(async () => accepted)
    const { result } = renderHook(() => useExportSupport(file, check), {
      wrapper: StrictMode,
    })

    await waitFor(() => expect(result.current.checking).toBe(false))
    expect(check).toHaveBeenCalledTimes(1)
    expect(result.current.supported).toBe(true)
  })

  it('falha inesperada da verificação não vira recusa', async () => {
    const check = vi.fn(async () => {
      throw new Error('boom')
    })
    const { result } = renderHook(() => useExportSupport(file, check))

    await waitFor(() => expect(result.current.checking).toBe(false))
    expect(result.current.supported).toBe(true)
    expect(result.current.reason).toBeNull()
  })
})
