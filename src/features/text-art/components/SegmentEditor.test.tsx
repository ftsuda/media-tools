import { render, screen, fireEvent } from '@testing-library/react'
import { SegmentEditor } from './SegmentEditor'
import { useTextArtStore } from '../store/textArtStore'

// T071 — SegmentEditor: adicionar, remover, marcar início/fim na posição atual
// Nota: os inputs de tempo são type="text" com formato MM:SS.mmm (role=textbox)

beforeEach(() => {
  useTextArtStore.setState({ overlays: [], selectedOverlayId: null, segments: [], recordingState: 'idle' })
})

describe('SegmentEditor', () => {
  it('renderiza campos de início e fim', () => {
    render(<SegmentEditor />)
    expect(screen.getByRole('textbox', { name: /tempo de início do segmento/i })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: /tempo de fim do segmento/i })).toBeInTheDocument()
  })

  it('botão de adicionar está presente', () => {
    render(<SegmentEditor />)
    expect(screen.getByRole('button', { name: /adicionar segmento/i })).toBeInTheDocument()
  })

  it('adicionar segmento válido insere no store', () => {
    render(<SegmentEditor />)
    const startInput = screen.getByRole('textbox', { name: /tempo de início do segmento/i })
    const endInput = screen.getByRole('textbox', { name: /tempo de fim do segmento/i })
    // Digitar e commitar via blur (parseTime aceita segundos como inteiro)
    fireEvent.change(startInput, { target: { value: '1' } })
    fireEvent.blur(startInput)
    fireEvent.change(endInput, { target: { value: '5' } })
    fireEvent.blur(endInput)
    fireEvent.click(screen.getByRole('button', { name: /adicionar segmento/i }))
    expect(useTextArtStore.getState().segments).toHaveLength(1)
  })

  it('marcar início captura currentTime', () => {
    render(<SegmentEditor currentTime={3.5} />)
    fireEvent.click(screen.getByRole('button', { name: /marcar início/i }))
    // Component displays time via formatTime: 3.5s → "00:03.500"
    const input = screen.getByRole('textbox', { name: /tempo de início do segmento/i }) as HTMLInputElement
    expect(input.value).toBe('00:03.500')
  })

  it('marcar fim captura currentTime', () => {
    render(<SegmentEditor currentTime={7.2} />)
    fireEvent.click(screen.getByRole('button', { name: /marcar fim/i }))
    const input = screen.getByRole('textbox', { name: /tempo de fim do segmento/i }) as HTMLInputElement
    expect(input.value).toBe('00:07.200')
  })

  it('botão de remover exclui segmento', () => {
    useTextArtStore.setState({ segments: [{ start: 0, end: 5 }] })
    render(<SegmentEditor />)
    fireEvent.click(screen.getByRole('button', { name: /remover segmento 1/i }))
    expect(useTextArtStore.getState().segments).toHaveLength(0)
  })
})
