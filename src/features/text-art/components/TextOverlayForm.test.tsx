import { render, screen, fireEvent } from '@testing-library/react'
import { TextOverlayForm } from './TextOverlayForm'
import { useTextArtStore } from '../store/textArtStore'
import type { TextOverlay } from '../../../types'

// T059 — fonte, negrito/itálico, alinhamento, tamanho, cor
// T060 — contorno e sombra (campos futuros, testamos base por ora)
// T061 — opacidade

const BASE: TextOverlay = {
  id: 'ov1',
  type: 'text',
  content: 'Olá mundo',
  x: 100,
  y: 100,
  rotation: 0,
  opacity: 0.8,
  fontSize: 48,
  fontFamily: 'Arial',
  color: '#ffffff',
  bold: false,
  italic: false,
}

beforeEach(() => {
  useTextArtStore.setState({
    overlays: [{ ...BASE }],
    selectedOverlayId: 'ov1',
    segments: [],
    recordingState: 'idle',
  })
})

describe('TextOverlayForm', () => {
  it('exibe textarea com o conteúdo do overlay', () => {
    render(<TextOverlayForm overlay={BASE} />)
    const textarea = screen.getByRole('textbox', { name: /conteúdo/i }) as HTMLTextAreaElement
    expect(textarea.value).toBe('Olá mundo')
  })

  it('atualiza conteúdo ao digitar na textarea', () => {
    render(<TextOverlayForm overlay={BASE} />)
    const textarea = screen.getByRole('textbox', { name: /conteúdo/i })
    fireEvent.change(textarea, { target: { value: 'Novo texto' } })
    const overlay = useTextArtStore.getState().overlays[0]
    expect(overlay.type === 'text' && overlay.content).toBe('Novo texto')
  })

  it('select de fonte está presente', () => {
    render(<TextOverlayForm overlay={BASE} />)
    expect(screen.getByRole('combobox', { name: /família da fonte/i })).toBeInTheDocument()
  })

  it('botão negrito alterna bold', () => {
    render(<TextOverlayForm overlay={BASE} />)
    fireEvent.click(screen.getByRole('button', { name: /negrito/i }))
    const overlay = useTextArtStore.getState().overlays[0]
    expect(overlay.type === 'text' && overlay.bold).toBe(true)
  })

  it('botão itálico alterna italic', () => {
    render(<TextOverlayForm overlay={BASE} />)
    fireEvent.click(screen.getByRole('button', { name: /itálico/i }))
    const overlay = useTextArtStore.getState().overlays[0]
    expect(overlay.type === 'text' && overlay.italic).toBe(true)
  })

  // T061 — transparência (controle de opacidade invertido, em BaseOverlayControls)
  it('slider de transparência existe e mostra valor atual', () => {
    render(<TextOverlayForm overlay={BASE} />)
    // opacity=0.8 → transparência 20 (escala 0-100, invertida)
    const slider = screen.getByRole('slider', { name: /^transparência$/i })
    expect(slider).toBeInTheDocument()
    expect(slider).toHaveValue('20')
  })

  it('slider de transparência atualiza o store', () => {
    render(<TextOverlayForm overlay={BASE} />)
    // transparência 50 → opacity 0.5
    fireEvent.change(screen.getByRole('slider', { name: /^transparência$/i }), { target: { value: '50' } })
    const overlay = useTextArtStore.getState().overlays[0]
    expect(overlay.opacity).toBeCloseTo(0.5, 5)
  })
})
