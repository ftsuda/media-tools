import { useEffect } from 'react'
import { useCropStore } from '../store/cropStore'
import { isEditableTarget } from '../../../shared/utils/isEditableTarget'
import { clamp } from '../../../shared/utils/math'

/**
 * Ajuste fino da seleção de crop pelas setas do teclado:
 * move 1px de display por toque (10px com Shift), sem sair da imagem.
 * A página de crop não tem vídeo, então não conflita com o passo de frames.
 */
export function useCropNudge(displayWidth: number, displayHeight: number) {
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return
      if (e.defaultPrevented) return
      if (e.altKey || e.ctrlKey || e.metaKey) return
      if (isEditableTarget(e.target)) return

      const { selection, setSelection } = useCropStore.getState()
      if (!selection || displayWidth <= 0 || displayHeight <= 0) return

      e.preventDefault()
      const px = e.shiftKey ? 10 : 1
      const dx = e.key === 'ArrowLeft' ? -px : e.key === 'ArrowRight' ? px : 0
      const dy = e.key === 'ArrowUp' ? -px : e.key === 'ArrowDown' ? px : 0

      setSelection({
        ...selection,
        x: clamp(selection.x + dx / displayWidth, 0, 1 - selection.width),
        y: clamp(selection.y + dy / displayHeight, 0, 1 - selection.height),
      })
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [displayWidth, displayHeight])
}
