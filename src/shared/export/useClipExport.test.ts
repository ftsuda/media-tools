import { describe, it, expect, beforeEach, vi } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { useClipExport } from './useClipExport'
import { useExportStore } from '../stores/exportStore'
import { ExportError } from './types'
import type { ExportClipResult } from './exportClip'

// T125 — hook único de exportação: transições de estado, progresso,
// cancelamento e download com o nome certo.

const file = new Blob(['x'], { type: 'video/webm' })

function fakeResult(overrides: Partial<ExportClipResult> = {}): ExportClipResult {
  return {
    blob: new Blob(['out'], { type: 'video/mp4' }),
    fileName: 'ferias-trecho.mp4',
    mimeType: 'video/mp4',
    extension: 'mp4',
    format: 'mp4',
    width: 320,
    height: 180,
    fps: 25,
    frames: 25,
    duration: 1,
    hasAudio: true,
    ...overrides,
  }
}

const request = { file, segments: [{ start: 0, end: 1 }] }

beforeEach(() => {
  useExportStore.getState().reset()
})

describe('useClipExport', () => {
  it('percorre idle → exporting → idle e baixa com o nome do núcleo', async () => {
    const download = vi.fn()
    const result = fakeResult()
    const run = vi.fn(async (_options: unknown) => result)

    const hook = renderHook(() =>
      useClipExport({ baseName: 'ferias', run: run as never, download }),
    )
    expect(hook.result.current.status).toBe('idle')

    await act(async () => {
      await hook.result.current.start(request)
    })

    expect(run).toHaveBeenCalledTimes(1)
    expect(run.mock.calls[0]![0]).toMatchObject({ baseName: 'ferias', file })
    expect(download).toHaveBeenCalledWith(result.blob, 'ferias-trecho.mp4')
    expect(hook.result.current.status).toBe('idle')
    expect(hook.result.current.progress).toBe(1)
    expect(hook.result.current.error).toBeNull()
  })

  it('expõe o progresso reportado pelo núcleo', async () => {
    const run = vi.fn(async (options: { onProgress?: (p: number) => void }) => {
      options.onProgress?.(0.25)
      options.onProgress?.(0.75)
      return fakeResult()
    })

    const hook = renderHook(() =>
      useClipExport({ run: run as never, download: vi.fn() }),
    )

    const seen: number[] = []
    const unsubscribe = useExportStore.subscribe((s) => seen.push(s.progress))

    await act(async () => {
      await hook.result.current.start(request)
    })
    unsubscribe()

    expect(seen).toContain(0.25)
    expect(seen).toContain(0.75)
    expect(hook.result.current.progress).toBe(1)
  })

  it('isExporting fica verdadeiro enquanto o núcleo trabalha', async () => {
    let resolve!: (r: ExportClipResult) => void
    const run = vi.fn(() => new Promise<ExportClipResult>((r) => { resolve = r }))

    const hook = renderHook(() => useClipExport({ run: run as never, download: vi.fn() }))

    let pending!: Promise<unknown>
    act(() => {
      pending = hook.result.current.start(request)
    })

    await waitFor(() => expect(hook.result.current.isExporting).toBe(true))

    await act(async () => {
      resolve(fakeResult())
      await pending
    })

    expect(hook.result.current.isExporting).toBe(false)
  })

  it('ignora um segundo start enquanto o primeiro corre', async () => {
    let resolve!: (r: ExportClipResult) => void
    const run = vi.fn(() => new Promise<ExportClipResult>((r) => { resolve = r }))

    const hook = renderHook(() => useClipExport({ run: run as never, download: vi.fn() }))

    let pending!: Promise<unknown>
    act(() => {
      pending = hook.result.current.start(request)
    })
    await waitFor(() => expect(hook.result.current.isExporting).toBe(true))

    await act(async () => {
      const second = await hook.result.current.start(request)
      expect(second).toBeNull()
    })

    expect(run).toHaveBeenCalledTimes(1)

    await act(async () => {
      resolve(fakeResult())
      await pending
    })
  })

  it('cancelar aborta o sinal e volta a ocioso, sem mensagem de erro', async () => {
    const download = vi.fn()
    const run = vi.fn(
      (options: { signal?: AbortSignal }) =>
        new Promise<ExportClipResult>((_, reject) => {
          options.signal?.addEventListener('abort', () =>
            reject(new ExportError('Cancelado', 'A exportação foi cancelada.')),
          )
        }),
    )

    const hook = renderHook(() => useClipExport({ run: run as never, download }))

    let pending!: Promise<unknown>
    act(() => {
      pending = hook.result.current.start(request)
    })
    await waitFor(() => expect(hook.result.current.isExporting).toBe(true))

    await act(async () => {
      hook.result.current.cancel()
      await pending
    })

    expect(hook.result.current.status).toBe('idle')
    expect(hook.result.current.error).toBeNull()
    expect(download).not.toHaveBeenCalled()
  })

  it('desmontar durante a exportação aborta o sinal', async () => {
    const aborted: boolean[] = []
    const run = vi.fn(
      (options: { signal?: AbortSignal }) =>
        new Promise<ExportClipResult>((_, reject) => {
          options.signal?.addEventListener('abort', () => {
            aborted.push(true)
            reject(new ExportError('Cancelado', 'cancelada'))
          })
        }),
    )

    const hook = renderHook(() => useClipExport({ run: run as never, download: vi.fn() }))

    let pending!: Promise<unknown>
    act(() => {
      pending = hook.result.current.start(request)
    })
    await waitFor(() => expect(hook.result.current.isExporting).toBe(true))

    hook.unmount()
    await act(async () => {
      await pending
    })

    expect(aborted).toEqual([true])
  })

  it('erro do núcleo vira mensagem exibível, sem download', async () => {
    const download = vi.fn()
    const run = vi.fn(async () => {
      throw new ExportError('CodecNaoSuportado', 'sem H.264 nem VP9')
    })

    const hook = renderHook(() => useClipExport({ run: run as never, download }))

    await act(async () => {
      const result = await hook.result.current.start(request)
      expect(result).toBeNull()
    })

    expect(hook.result.current.status).toBe('error')
    expect(hook.result.current.error).toContain('sem H.264 nem VP9')
    expect(download).not.toHaveBeenCalled()
  })

  it('clearError limpa a mensagem e devolve ao ocioso', async () => {
    const run = vi.fn(async () => {
      throw new ExportError('TrechoVazio', 'Marque ao menos um trecho.')
    })

    const hook = renderHook(() => useClipExport({ run: run as never, download: vi.fn() }))

    await act(async () => {
      await hook.result.current.start(request)
    })
    expect(hook.result.current.status).toBe('error')

    act(() => {
      hook.result.current.clearError()
    })

    expect(hook.result.current.status).toBe('idle')
    expect(hook.result.current.error).toBeNull()
  })

  it('onDone recebe os metadados da saída', async () => {
    const onDone = vi.fn()
    const result = fakeResult({ frames: 42 })

    const hook = renderHook(() =>
      useClipExport({ run: (async () => result) as never, download: vi.fn(), onDone }),
    )

    await act(async () => {
      await hook.result.current.start(request)
    })

    expect(onDone).toHaveBeenCalledWith(result)
  })
})
