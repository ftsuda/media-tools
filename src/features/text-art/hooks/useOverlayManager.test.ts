import { renderHook, act } from '@testing-library/react'
import { useOverlayManager } from './useOverlayManager'
import { useTextArtStore } from '../store/textArtStore'

// T058 — useOverlayManager: CRUD de overlays no textArtStore

beforeEach(() => {
  useTextArtStore.setState({ overlays: [], selectedOverlayId: null, segments: [], recordingState: 'idle' })
})

const TEXT_INIT = {
  type: 'text' as const,
  content: 'Olá',
  x: 100,
  y: 100,
  rotation: 0,
  opacity: 1,
  fontSize: 48,
  fontFamily: 'Arial',
  color: '#ffffff',
  bold: false,
  italic: false,
}

describe('useOverlayManager', () => {
  it('addTextOverlay adiciona overlay de texto ao store', () => {
    const { result } = renderHook(() => useOverlayManager())

    act(() => {
      result.current.addTextOverlay(TEXT_INIT)
    })

    const overlays = useTextArtStore.getState().overlays
    expect(overlays).toHaveLength(1)
    expect(overlays[0].type).toBe('text')
  })

  it('addEmojiOverlay adiciona overlay de emoji', () => {
    const { result } = renderHook(() => useOverlayManager())

    act(() => {
      result.current.addEmojiOverlay({ x: 50, y: 50, rotation: 0, opacity: 1, emoji: '🎉', fontSize: 64 })
    })

    const overlays = useTextArtStore.getState().overlays
    expect(overlays[0].type).toBe('emoji')
  })

  it('updateOverlay atualiza campos do overlay selecionado', () => {
    useTextArtStore.setState({
      overlays: [{ ...TEXT_INIT, id: 'ov1', type: 'text' }],
      selectedOverlayId: 'ov1',
    })
    const { result } = renderHook(() => useOverlayManager())

    act(() => {
      result.current.updateOverlay('ov1', { content: 'Atualizado' })
    })

    const overlay = useTextArtStore.getState().overlays[0]
    expect(overlay.type === 'text' && overlay.content).toBe('Atualizado')
  })

  it('removeOverlay remove o overlay do store', () => {
    useTextArtStore.setState({
      overlays: [{ ...TEXT_INIT, id: 'ov1', type: 'text' }],
      selectedOverlayId: 'ov1',
    })
    const { result } = renderHook(() => useOverlayManager())

    act(() => {
      result.current.removeOverlay('ov1')
    })

    expect(useTextArtStore.getState().overlays).toHaveLength(0)
  })

  it('selectOverlay define o selectedOverlayId no store', () => {
    useTextArtStore.setState({
      overlays: [{ ...TEXT_INIT, id: 'ov1', type: 'text' }],
      selectedOverlayId: null,
    })
    const { result } = renderHook(() => useOverlayManager())

    act(() => {
      result.current.selectOverlay('ov1')
    })

    expect(useTextArtStore.getState().selectedOverlayId).toBe('ov1')
  })

  it('selectedOverlay retorna o overlay selecionado', () => {
    useTextArtStore.setState({
      overlays: [{ ...TEXT_INIT, id: 'ov2', type: 'text' }],
      selectedOverlayId: 'ov2',
    })
    const { result } = renderHook(() => useOverlayManager())

    expect(result.current.selectedOverlay?.id).toBe('ov2')
  })
})
