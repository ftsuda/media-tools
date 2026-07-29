import { createRef } from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { ExtractionControls } from './ExtractionControls'
import { useFrameExtractorStore } from '../store/frameExtractorStore'

// T036 — ExtractionControls: campos nº frames, início %, fim %; botão extrair

const mockExtract = vi.fn()
vi.mock('../hooks/useAutoExtraction', () => ({
  useAutoExtraction: () => ({ extract: mockExtract, isExtracting: false, progress: 0 }),
}))

function renderControls() {
  const ref = createRef<HTMLVideoElement>()
  render(<ExtractionControls videoRef={ref} />)
}

describe('ExtractionControls', () => {
  beforeEach(() => {
    mockExtract.mockClear()
    useFrameExtractorStore.setState({ segments: [] })
  })

  it('renderiza campo de número de frames', () => {
    renderControls()
    expect(screen.getByRole('spinbutton', { name: /número de frames/i })).toBeInTheDocument()
  })

  it('renderiza campos de início e fim %', () => {
    renderControls()
    expect(screen.getByRole('spinbutton', { name: /início/i })).toBeInTheDocument()
    expect(screen.getByRole('spinbutton', { name: /fim/i })).toBeInTheDocument()
  })

  it('renderiza botão extrair', () => {
    renderControls()
    expect(screen.getByRole('button', { name: /extrair/i })).toBeInTheDocument()
  })

  it('valor padrão de frames é 10', () => {
    renderControls()
    const input = screen.getByRole('spinbutton', { name: /número de frames/i }) as HTMLInputElement
    expect(input.value).toBe('10')
  })

  it('alterar número de frames atualiza o campo', () => {
    renderControls()
    const input = screen.getByRole('spinbutton', { name: /número de frames/i }) as HTMLInputElement
    fireEvent.change(input, { target: { value: '20' } })
    expect(input.value).toBe('20')
  })

  it('clique em extrair chama extract com os parâmetros corretos', () => {
    renderControls()
    fireEvent.click(screen.getByRole('button', { name: /extrair/i }))
    expect(mockExtract).toHaveBeenCalledWith({ count: 10, startPct: 0, endPct: 100 })
  })

  // T165 — o alcance da extração mudou conforme os trechos; a tela precisa dizer
  it('sem trecho marcado, avisa que cobre o vídeo inteiro', () => {
    useFrameExtractorStore.setState({ segments: [] })
    renderControls()
    expect(screen.getByRole('status')).toHaveTextContent(/vídeo inteiro/i)
  })

  it('com trechos marcados, avisa que cobre só eles', () => {
    useFrameExtractorStore.setState({
      segments: [{ start: 1, end: 2 }, { start: 5, end: 6 }],
    })
    renderControls()
    expect(screen.getByRole('status')).toHaveTextContent(/só dos 2 trecho/i)
  })
})
