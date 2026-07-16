import { useEffect } from 'react'
import { useCropStore } from '../store/cropStore'
import { isEditableTarget } from '../../../shared/utils/isEditableTarget'
import type { CropSelection } from '../../../types'

const QUIET_MS = 500
const MAX_HISTORY = 50

/**
 * Undo (Ctrl/Cmd+Z) da seleção de crop.
 * Mudanças em rajada (arrastar/redimensionar geram dezenas de setSelection)
 * viram UMA entrada de histórico: o estado anterior à rajada é empilhado na
 * primeira mudança, e o estado "estável" só é atualizado após 500ms de calma.
 */
export function useCropUndo() {
  useEffect(() => {
    const stack: (CropSelection | null)[] = []
    let stable: CropSelection | null = useCropStore.getState().selection
    let timer: ReturnType<typeof setTimeout> | null = null
    let undoing = false

    const unsub = useCropStore.subscribe((state, prev) => {
      if (state.selection === prev.selection) return
      if (undoing) return

      if (!timer) {
        stack.push(stable)
        if (stack.length > MAX_HISTORY) stack.shift()
      } else {
        clearTimeout(timer)
      }
      timer = setTimeout(() => {
        stable = useCropStore.getState().selection
        timer = null
      }, QUIET_MS)
    })

    function onKeyDown(e: KeyboardEvent) {
      if (e.key.toLowerCase() !== 'z') return
      if (!e.ctrlKey && !e.metaKey) return
      if (e.shiftKey || e.altKey) return
      if (isEditableTarget(e.target)) return
      if (stack.length === 0) return

      e.preventDefault()
      if (timer) {
        clearTimeout(timer)
        timer = null
      }
      const previous = stack.pop() ?? null
      undoing = true
      useCropStore.getState().setSelection(previous)
      undoing = false
      stable = previous
    }

    window.addEventListener('keydown', onKeyDown)
    return () => {
      unsub()
      window.removeEventListener('keydown', onKeyDown)
      if (timer) clearTimeout(timer)
    }
  }, [])
}
