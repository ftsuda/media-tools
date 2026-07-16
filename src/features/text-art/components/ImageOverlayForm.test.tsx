import { render, screen, fireEvent } from '@testing-library/react'
import { ImageOverlayForm } from './ImageOverlayForm'
import { useTextArtStore } from '../store/textArtStore'
import type { ImageOverlay } from '../../../types'

// T063 — ImageOverlayForm: transparência, escala, rotação

const BASE: ImageOverlay = {
  id: 'img1',
  type: 'image',
  src: 'blob:mock',
  x: 200,
  y: 200,
  rotation: 0,
  opacity: 1,
  scale: 1,
}

beforeEach(() => {
  useTextArtStore.setState({
    overlays: [{ ...BASE }],
    selectedOverlayId: 'img1',
    segments: [],
    recordingState: 'idle',
  })
})

describe('ImageOverlayForm', () => {
  it('renderiza slider de transparência', () => {
    render(<ImageOverlayForm overlay={BASE} />)
    expect(screen.getByRole('slider', { name: /^transparência$/i })).toBeInTheDocument()
  })

  it('renderiza slider de escala', () => {
    render(<ImageOverlayForm overlay={BASE} />)
    expect(screen.getByRole('slider', { name: /escala da imagem/i })).toBeInTheDocument()
  })

  it('renderiza slider de rotação', () => {
    render(<ImageOverlayForm overlay={BASE} />)
    expect(screen.getByRole('slider', { name: /rotação da imagem/i })).toBeInTheDocument()
  })

  it('slider de transparência atualiza o store', () => {
    render(<ImageOverlayForm overlay={BASE} />)
    // transparência 60 → opacity 0.4 (escala invertida)
    fireEvent.change(screen.getByRole('slider', { name: /^transparência$/i }), {
      target: { value: '60' },
    })
    expect(useTextArtStore.getState().overlays[0].opacity).toBeCloseTo(0.4, 5)
  })

  it('slider de escala atualiza o store', () => {
    render(<ImageOverlayForm overlay={BASE} />)
    fireEvent.change(screen.getByRole('slider', { name: /escala da imagem/i }), {
      target: { value: '1.5' },
    })
    const overlay = useTextArtStore.getState().overlays[0]
    expect(overlay.type === 'image' && overlay.scale).toBeCloseTo(1.5, 5)
  })

  it('slider de rotação atualiza o store', () => {
    render(<ImageOverlayForm overlay={BASE} />)
    fireEvent.change(screen.getByRole('slider', { name: /rotação da imagem/i }), {
      target: { value: '45' },
    })
    expect(useTextArtStore.getState().overlays[0].rotation).toBe(45)
  })
})
