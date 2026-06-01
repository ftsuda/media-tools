import { render, screen, fireEvent } from '@testing-library/react'
import { BlurredBackgroundControls } from './BlurredBackgroundControls'

// T077 — BlurredBackgroundControls: toggle e campo de frame desabilitado quando inactive

describe('BlurredBackgroundControls', () => {
  it('renderiza checkbox de ativação', () => {
    render(
      <BlurredBackgroundControls
        enabled={false} referenceFrame={0} onToggle={vi.fn()} onFrameChange={vi.fn()}
      />,
    )
    expect(screen.getByRole('checkbox', { name: /ativar fundo blurred/i })).toBeInTheDocument()
  })

  it('campo de frame está desabilitado quando não ativo', () => {
    render(
      <BlurredBackgroundControls
        enabled={false} referenceFrame={0} onToggle={vi.fn()} onFrameChange={vi.fn()}
      />,
    )
    expect(screen.getByRole('spinbutton', { name: /frame de referência/i })).toBeDisabled()
  })

  it('campo de frame está habilitado quando ativo', () => {
    render(
      <BlurredBackgroundControls
        enabled={true} referenceFrame={0} onToggle={vi.fn()} onFrameChange={vi.fn()}
      />,
    )
    expect(screen.getByRole('spinbutton', { name: /frame de referência/i })).not.toBeDisabled()
  })

  it('toggle chama onToggle com valor correto', () => {
    const onToggle = vi.fn()
    render(
      <BlurredBackgroundControls
        enabled={false} referenceFrame={0} onToggle={onToggle} onFrameChange={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByRole('checkbox', { name: /ativar fundo blurred/i }))
    expect(onToggle).toHaveBeenCalledWith(true)
  })
})
