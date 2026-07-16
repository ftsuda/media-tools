import { render, screen, fireEvent } from '@testing-library/react'
import { AdjustControls } from './AdjustControls'
import { useCropStore } from '../store/cropStore'
import { DEFAULT_ADJUSTMENTS } from '../utils/buildFilter'

// Ajustes de imagem — sliders de brilho/contraste/saturação

beforeEach(() => {
  useCropStore.setState({ adjustments: DEFAULT_ADJUSTMENTS })
})

describe('AdjustControls', () => {
  it('renderiza os três sliders com valor padrão 100', () => {
    render(<AdjustControls />)
    for (const label of [/^brilho$/i, /^contraste$/i, /^saturação$/i]) {
      expect(screen.getByRole('slider', { name: label })).toHaveValue('100')
    }
  })

  it('mover um slider atualiza o store', () => {
    render(<AdjustControls />)
    fireEvent.change(screen.getByRole('slider', { name: /^brilho$/i }), { target: { value: '130' } })
    expect(useCropStore.getState().adjustments.brightness).toBe(130)
    expect(useCropStore.getState().adjustments.contrast).toBe(100)
  })

  it('redefinir volta os ajustes ao padrão', () => {
    useCropStore.setState({ adjustments: { brightness: 150, contrast: 80, saturation: 120 } })
    render(<AdjustControls />)

    fireEvent.click(screen.getByRole('button', { name: /redefinir ajustes/i }))

    expect(useCropStore.getState().adjustments).toEqual(DEFAULT_ADJUSTMENTS)
  })

  it('botão redefinir fica desabilitado nos valores padrão', () => {
    render(<AdjustControls />)
    expect(screen.getByRole('button', { name: /redefinir ajustes/i })).toBeDisabled()
  })
})
