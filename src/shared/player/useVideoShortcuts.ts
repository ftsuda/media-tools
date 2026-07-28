import { useEffect } from 'react'
import { useExportStore } from '../stores/exportStore'
import { isEditableTarget } from '../utils/isEditableTarget'
import type { VideoController } from './useVideoController'

/**
 * T138 — Registro central de atalhos.
 *
 * Antes havia dois listeners de teclado independentes — as setas em
 * `useKeyboardFrameStep` e o `M` dentro do `SegmentEditor` — e nenhum lugar
 * onde inibir os dois de uma vez. É o D08: uma seta durante a gravação pausava
 * o vídeo e congelava o arquivo. Agora é **um** listener, e ele não faz
 * absolutamente nada enquanto uma exportação está em curso.
 *
 * | Tecla | Ação |
 * |---|---|
 * | `←` / `→` | quadro anterior / próximo (pausa antes) |
 * | `Espaço` | reproduzir / pausar |
 * | `M` | marcar início; com o início marcado, fecha o trecho |
 * | `I` / `O` | marcar início / fim na posição atual |
 * | `Home` / `End` | ir ao começo / ao fim |
 */

export interface VideoShortcutHandlers {
  markSegment?: (time: number) => void
  markStart?: (time: number) => void
  markEnd?: (time: number) => void
}

/**
 * Sliders de posição do vídeo (`data-video-seek`) recebem o passo de quadro em
 * vez do ajuste nativo do range — é o foco mais comum ao procurar um trecho.
 */
function isVideoSeekTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.dataset.videoSeek !== undefined
}

/**
 * `Espaço` em um botão focado já o aciona; interceptar aqui faria o clique e o
 * play/pause acontecerem juntos.
 */
function isActivatableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  return tag === 'BUTTON' || tag === 'A' || target.getAttribute('role') === 'button'
}

export function useVideoShortcuts(
  controller: VideoController,
  handlers: VideoShortcutHandlers = {},
): void {
  const { markSegment, markStart, markEnd } = handlers

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.defaultPrevented) return
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
      // D08 — durante a exportação o teclado fica inteiramente inerte
      if (useExportStore.getState().status === 'exporting') return

      const editable = isEditableTarget(e.target)
      const now = () => controller.time.get()

      switch (e.key) {
        case 'ArrowLeft':
        case 'ArrowRight': {
          if (editable && !isVideoSeekTarget(e.target)) return
          if (!controller.hasVideo) return
          e.preventDefault()
          if (e.key === 'ArrowRight') controller.stepForward()
          else controller.stepBackward()
          return
        }
        case ' ': {
          if (editable || isActivatableTarget(e.target)) return
          if (!controller.hasVideo) return
          e.preventDefault()
          controller.togglePlay()
          return
        }
        case 'Home':
        case 'End': {
          if (editable) return
          e.preventDefault()
          controller.seek(e.key === 'Home' ? 0 : controller.duration)
          return
        }
        default: {
          if (editable) return
          const key = e.key.toLowerCase()
          if (key === 'm' && markSegment) {
            e.preventDefault()
            markSegment(now())
          } else if (key === 'i' && markStart) {
            e.preventDefault()
            markStart(now())
          } else if (key === 'o' && markEnd) {
            e.preventDefault()
            markEnd(now())
          }
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [controller, markSegment, markStart, markEnd])
}
