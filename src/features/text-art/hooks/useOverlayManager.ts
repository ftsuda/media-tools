import { useTextArtStore } from '../store/textArtStore'
import type { OverlayInit, Overlay, TextOverlay, EmojiOverlay, ImageOverlay } from '../../../types'

type TextInit = Omit<TextOverlay, 'id'>
type EmojiInit = Omit<EmojiOverlay, 'id'>
type ImageInit = Omit<ImageOverlay, 'id'>

export function useOverlayManager() {
  const addOverlay = useTextArtStore((s) => s.addOverlay)
  const updateOverlay = useTextArtStore((s) => s.updateOverlay)
  const removeOverlay = useTextArtStore((s) => s.removeOverlay)
  const selectOverlay = useTextArtStore((s) => s.selectOverlay)
  const overlays = useTextArtStore((s) => s.overlays)
  const selectedOverlayId = useTextArtStore((s) => s.selectedOverlayId)

  const selectedOverlay = overlays.find((o) => o.id === selectedOverlayId) ?? null

  function addTextOverlay(init: Omit<TextInit, 'type'>) {
    addOverlay({ ...init, type: 'text' } as OverlayInit)
  }

  function addEmojiOverlay(init: Omit<EmojiInit, 'type'>) {
    addOverlay({ ...init, type: 'emoji' } as OverlayInit)
  }

  function addImageOverlay(init: Omit<ImageInit, 'type'>) {
    addOverlay({ ...init, type: 'image' } as OverlayInit)
  }

  return {
    overlays,
    selectedOverlay,
    selectedOverlayId,
    addTextOverlay,
    addEmojiOverlay,
    addImageOverlay,
    updateOverlay: (id: string, updates: Partial<Overlay>) => updateOverlay(id, updates),
    removeOverlay,
    selectOverlay,
  }
}
