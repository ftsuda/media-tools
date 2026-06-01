import { render, screen, fireEvent } from '@testing-library/react'
import { FrameItem } from './FrameItem'
import type { Frame } from '../../../types'

// T038 — FrameItem: thumbnail, tempo, badge, seleção ao clicar

const frame: Frame = {
  id: 'f1',
  time: 5.5,
  dataUrl: 'data:image/jpeg;base64,abc',
  source: 'manual',
}

describe('FrameItem', () => {
  it('exibe a imagem thumbnail', () => {
    render(<FrameItem frame={frame} isSelected={false} onClick={() => {}} />)
    expect(screen.getByRole('img')).toHaveAttribute('src', frame.dataUrl)
  })

  it('exibe o tempo formatado', () => {
    render(<FrameItem frame={frame} isSelected={false} onClick={() => {}} />)
    expect(screen.getByText('00:05.500')).toBeInTheDocument()
  })

  it('exibe badge com source=manual', () => {
    render(<FrameItem frame={frame} isSelected={false} onClick={() => {}} />)
    expect(screen.getByText('manual')).toBeInTheDocument()
  })

  it('exibe badge com source=auto', () => {
    const autoFrame = { ...frame, source: 'auto' as const }
    render(<FrameItem frame={autoFrame} isSelected={false} onClick={() => {}} />)
    expect(screen.getByText('auto')).toBeInTheDocument()
  })

  it('chama onClick com o id do frame ao clicar', () => {
    const handleClick = vi.fn()
    render(<FrameItem frame={frame} isSelected={false} onClick={handleClick} />)
    fireEvent.click(screen.getByRole('button'))
    expect(handleClick).toHaveBeenCalledWith('f1')
  })

  it('tem aria-pressed=true quando selecionado', () => {
    render(<FrameItem frame={frame} isSelected={true} onClick={() => {}} />)
    expect(screen.getByRole('button')).toHaveAttribute('aria-pressed', 'true')
  })
})
