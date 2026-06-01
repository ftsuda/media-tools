import { render, screen, fireEvent } from '@testing-library/react'
import { ScalePresets } from './ScalePresets'
import { useCropStore } from '../store/cropStore'

// T051 — ScalePresets: botões 25/50/75/100% atualizam outputSize

const SEL = { x: 0.1, y: 0.1, width: 0.4, height: 0.2 }
// natural 1000×500 → crop 400×100

beforeEach(() => {
  useCropStore.setState({ selection: SEL, outputSize: null, squareMode: false, outScale: 1 })
})

describe('ScalePresets', () => {
  it('renderiza os 4 botões de preset', () => {
    render(<ScalePresets selection={SEL} naturalWidth={1000} naturalHeight={500} />)
    expect(screen.getByRole('button', { name: '25%' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '50%' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '75%' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '100%' })).toBeInTheDocument()
  })

  it('clique em 50% define outputSize com metade das dimensões naturais do crop', () => {
    render(<ScalePresets selection={SEL} naturalWidth={1000} naturalHeight={500} />)
    fireEvent.click(screen.getByRole('button', { name: '50%' }))
    const { outputSize } = useCropStore.getState()
    // crop = 400×100; 50% → 200×50
    expect(outputSize?.width).toBe(200)
    expect(outputSize?.height).toBe(50)
  })

  it('clique em 100% define outputSize igual ao crop natural', () => {
    render(<ScalePresets selection={SEL} naturalWidth={1000} naturalHeight={500} />)
    fireEvent.click(screen.getByRole('button', { name: '100%' }))
    const { outputSize } = useCropStore.getState()
    expect(outputSize?.width).toBe(400)
    expect(outputSize?.height).toBe(100)
  })

  it('clique em 25% define outScale 0.25', () => {
    render(<ScalePresets selection={SEL} naturalWidth={1000} naturalHeight={500} />)
    fireEvent.click(screen.getByRole('button', { name: '25%' }))
    const { outScale } = useCropStore.getState()
    expect(outScale).toBeCloseTo(0.25, 5)
  })
})
