import { render, screen, fireEvent } from '@testing-library/react'
import { VerticalPresets } from './VerticalPresets'
import { useCropStore } from '../store/cropStore'

// T052 — VerticalPresets: presets 9:16, 4:5, 1:1, 16:9 aplicam proporção na seleção

const SEL = { x: 0.2, y: 0.2, width: 0.6, height: 0.6 }

beforeEach(() => {
  useCropStore.setState({ selection: { ...SEL }, outputSize: null, squareMode: false, outScale: 1 })
})

describe('VerticalPresets', () => {
  it('renderiza os 4 botões de preset', () => {
    render(<VerticalPresets selection={SEL} dispRatio={1} />)
    expect(screen.getByRole('button', { name: '9:16' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '4:5' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '1:1' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '16:9' })).toBeInTheDocument()
  })

  it('preset 1:1 resulta em seleção quadrada (w === h)', () => {
    render(<VerticalPresets selection={SEL} dispRatio={1} />)
    fireEvent.click(screen.getByRole('button', { name: '1:1' }))
    const sel = useCropStore.getState().selection
    expect(sel).not.toBeNull()
    expect(sel!.width).toBeCloseTo(sel!.height, 5)
  })

  it('preset 16:9 resulta em proporção correta (w/h ≈ 16/9 * dispRatio)', () => {
    render(<VerticalPresets selection={SEL} dispRatio={1} />)
    fireEvent.click(screen.getByRole('button', { name: '16:9' }))
    const sel = useCropStore.getState().selection
    expect(sel).not.toBeNull()
    // Para dispRatio=1, w/h = 16/9
    expect(sel!.width / sel!.height).toBeCloseTo(16 / 9, 2)
  })

  it('preset 9:16 resulta em w/h ≈ 9/16 * dispRatio', () => {
    render(<VerticalPresets selection={SEL} dispRatio={1} />)
    fireEvent.click(screen.getByRole('button', { name: '9:16' }))
    const sel = useCropStore.getState().selection
    expect(sel).not.toBeNull()
    expect(sel!.width / sel!.height).toBeCloseTo(9 / 16, 2)
  })
})
