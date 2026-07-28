import { useCallback, useEffect, useRef } from 'react'
import { useExportStore } from '../stores/exportStore'
import { downloadBlob } from '../utils/download'
import { describeExportError } from './describeExportError'
import { exportClip, type ExportClipOptions, type ExportClipResult } from './exportClip'
import { isExportError } from './types'
import type { Segment } from '../../types'

/**
 * T125 — Hook único de exportação de trechos.
 *
 * Substitui os dois hooks de gravação em tempo real, um por ferramenta. Não
 * existe mais reprodução, `captureStream`, aquecimento de codificador nem
 * conversão pós-gravação: o hook chama o núcleo offline (FASE 11), acompanha o
 * progresso e baixa o resultado.
 *
 * O estado vive no `exportStore` (T132), então os controles das duas
 * ferramentas e os atalhos de teclado leem do mesmo lugar (D08).
 */

/** O que exportar; tudo o que o núcleo aceita, menos as dependências internas. */
export type ClipExportRequest = Omit<
  ExportClipOptions,
  'onProgress' | 'signal' | 'deps' | 'baseName' | 'segments'
> & { segments: Segment[] }

export interface UseClipExportOptions {
  /** Nome-base do arquivo baixado, sem extensão. */
  baseName?: string
  /** Chamado após o download, com os metadados da saída. */
  onDone?: (result: ExportClipResult) => void
  /** Injeção para teste: substitui o núcleo e o download. */
  run?: typeof exportClip
  download?: typeof downloadBlob
}

export interface UseClipExportReturn {
  status: 'idle' | 'exporting' | 'error'
  /** Progresso da exportação em curso, de 0 a 1. */
  progress: number
  error: string | null
  isExporting: boolean
  /** Dispara a exportação; resolve com o resultado ou `null` em caso de falha. */
  start: (request: ClipExportRequest) => Promise<ExportClipResult | null>
  cancel: () => void
  /** Limpa a mensagem de erro sem mexer em mais nada. */
  clearError: () => void
}

export function useClipExport(options: UseClipExportOptions = {}): UseClipExportReturn {
  const { baseName = 'video', onDone, run = exportClip, download = downloadBlob } = options

  const status = useExportStore((s) => s.status)
  const progress = useExportStore((s) => s.progress)
  const error = useExportStore((s) => s.error)

  const abortRef = useRef<AbortController | null>(null)
  // Só o dono da exportação em curso pode escrever no store: uma exportação
  // cancelada que ainda esteja desenrolando não pode sobrescrever a próxima
  const runIdRef = useRef(0)

  // Desmontar a página no meio da exportação libera o codificador
  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  const cancel = useCallback(() => {
    abortRef.current?.abort()
  }, [])

  const clearError = useCallback(() => {
    const store = useExportStore.getState()
    if (store.status === 'error') store.reset()
  }, [])

  const start = useCallback(
    async (request: ClipExportRequest): Promise<ExportClipResult | null> => {
      const store = useExportStore.getState()
      if (store.status === 'exporting') return null

      const controller = new AbortController()
      abortRef.current = controller
      const runId = ++runIdRef.current
      const isCurrent = () => runIdRef.current === runId

      store.start()

      try {
        const result = await run({
          ...request,
          baseName,
          signal: controller.signal,
          onProgress: (p) => {
            if (isCurrent()) useExportStore.getState().setProgress(p)
          },
        })

        if (!isCurrent()) return null

        download(result.blob, result.fileName)
        useExportStore.getState().finish()
        onDone?.(result)
        return result
      } catch (err) {
        if (!isCurrent()) return null
        if (isExportError(err) && err.code === 'Cancelado') {
          // Cancelar é uma escolha do usuário, não uma falha a reportar
          useExportStore.getState().reset()
        } else {
          useExportStore.getState().fail(describeExportError(err))
        }
        return null
      } finally {
        if (abortRef.current === controller) abortRef.current = null
      }
    },
    [baseName, download, onDone, run],
  )

  return {
    status,
    progress,
    error,
    isExporting: status === 'exporting',
    start,
    cancel,
    clearError,
  }
}
