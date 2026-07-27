import { useEffect, type RefObject } from 'react'
import { isEditableTarget } from '../utils/isEditableTarget'

/**
 * Indica se o alvo é um slider de posição de vídeo (marcado com
 * data-video-seek). Nesses sliders as setas devem pausar + passo de frame,
 * e não o ajuste nativo do range — é o foco mais comum ao buscar um trecho.
 */
function isVideoSeekTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.dataset.videoSeek !== undefined
}

/**
 * Navegação frame a frame com as setas ← → do teclado.
 * Se o vídeo estiver em reprodução, ele é pausado no mesmo instante e o
 * frame já avança/retrocede — facilita achar o ponto exato de um trecho.
 * Não interfere quando:
 * - o evento já foi tratado (ex.: nudge de overlays no canvas do TextArt);
 * - o foco está em um campo de formulário (inputs, sliders, selects),
 *   exceto sliders de posição do vídeo (data-video-seek), que recebem o
 *   passo de frame no lugar do ajuste nativo;
 * - há modificadores (Ctrl/Alt/Shift/Meta) pressionados.
 */
export function useKeyboardFrameStep(
  videoRef: RefObject<HTMLVideoElement | null>,
  stepForward: () => void,
  stepBackward: () => void,
) {
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
      if (e.defaultPrevented) return
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
      if (isEditableTarget(e.target) && !isVideoSeekTarget(e.target)) return

      const video = videoRef.current
      if (!video) return
      if (!video.paused) video.pause()

      e.preventDefault()
      if (e.key === 'ArrowRight') {
        stepForward()
      } else {
        stepBackward()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [videoRef, stepForward, stepBackward])
}
