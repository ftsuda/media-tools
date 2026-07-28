import { create } from 'zustand'

/**
 * T132 — Estado único de exportação.
 *
 * Antes cada ferramenta guardava o seu `recordingState`, e quem precisava saber
 * "está gravando?" — o renderizador do canvas, os atalhos de teclado — tinha de
 * escolher de qual store perguntar. Como só existe uma exportação por vez na
 * página, o estado é um só.
 */

export type ExportStatus = 'idle' | 'exporting' | 'error'

export interface ExportState {
  status: ExportStatus
  /** Progresso da exportação em curso, de 0 a 1. */
  progress: number
  /** Mensagem pronta para exibição; preenchida apenas em `error`. */
  error: string | null
  start: () => void
  setProgress: (progress: number) => void
  finish: () => void
  fail: (message: string) => void
  reset: () => void
}

export const useExportStore = create<ExportState>()((set) => ({
  status: 'idle',
  progress: 0,
  error: null,

  start: () => set({ status: 'exporting', progress: 0, error: null }),

  setProgress: (progress) =>
    set({ progress: Math.min(1, Math.max(0, progress)) }),

  finish: () => set({ status: 'idle', progress: 1, error: null }),

  fail: (error) => set({ status: 'error', error }),

  reset: () => set({ status: 'idle', progress: 0, error: null }),
}))

/** `true` enquanto uma exportação está em curso — usado para inibir controles (D08). */
export function isExporting(state: ExportState): boolean {
  return state.status === 'exporting'
}
