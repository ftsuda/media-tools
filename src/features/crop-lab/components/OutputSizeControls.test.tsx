import { render, screen, fireEvent } from '@testing-library/react'
import { OutputSizeControls } from './OutputSizeControls'
import { useCropStore } from '../store/cropStore'

// T050 — OutputSizeControls: campos L/A vinculados ao store, badge %

const SEL = { x: 0.1, y: 0.1, width: 0.5, height: 0.25 }
// natural 1000×1000 → crop 500×250

beforeEach(() => {
  useCropStore.setState({ selection: SEL, outputSize: null, squareMode: false, outScale: 1 })
})

describe('OutputSizeControls', () => {
  it('renderiza campos de largura e altura', () => {
    render(<OutputSizeControls selection={SEL} naturalWidth={1000} naturalHeight={1000} />)
    expect(screen.getByRole('spinbutton', { name: /largura/i })).toBeInTheDocument()
    expect(screen.getByRole('spinbutton', { name: /altura/i })).toBeInTheDocument()
  })

  it('mostra badge de porcentagem', () => {
    render(<OutputSizeControls selection={SEL} naturalWidth={1000} naturalHeight={1000} />)
    expect(screen.getByText(/100%/)).toBeInTheDocument()
  })

  it('exibe dimensões baseadas na seleção natural quando outputSize é null', () => {
    render(<OutputSizeControls selection={SEL} naturalWidth={1000} naturalHeight={1000} />)
    const widthInput = screen.getByRole('spinbutton', { name: /largura/i }) as HTMLInputElement
    const heightInput = screen.getByRole('spinbutton', { name: /altura/i }) as HTMLInputElement
    expect(Number(widthInput.value)).toBe(500)
    expect(Number(heightInput.value)).toBe(250)
  })

  it('atualiza altura proporcional ao mudar largura', () => {
    render(<OutputSizeControls selection={SEL} naturalWidth={1000} naturalHeight={1000} />)
    const widthInput = screen.getByRole('spinbutton', { name: /largura/i })
    fireEvent.change(widthInput, { target: { value: '250' } })
    const { outputSize } = useCropStore.getState()
    expect(outputSize?.width).toBe(250)
    expect(outputSize?.height).toBe(125) // 250/500 * 250
  })

  it('atualiza largura proporcional ao mudar altura', () => {
    render(<OutputSizeControls selection={SEL} naturalWidth={1000} naturalHeight={1000} />)
    const heightInput = screen.getByRole('spinbutton', { name: /altura/i })
    fireEvent.change(heightInput, { target: { value: '500' } })
    const { outputSize } = useCropStore.getState()
    expect(outputSize?.height).toBe(500)
    expect(outputSize?.width).toBe(1000) // 500/250 * 500
  })

  it('exibe 50% quando outputSize é metade do natural', () => {
    useCropStore.setState({ outputSize: { width: 250, height: 125 } })
    render(<OutputSizeControls selection={SEL} naturalWidth={1000} naturalHeight={1000} />)
    expect(screen.getByText(/50%/)).toBeInTheDocument()
  })
})
