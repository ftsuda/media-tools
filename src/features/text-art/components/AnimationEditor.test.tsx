import { render, screen } from '@testing-library/react'
import { AnimationEditor } from './AnimationEditor'
import type { TextOverlay, ImageOverlay } from '../../../types'

// T069 — AnimationEditor: campos habilitados só para texto/emoji; desabilitados para imagem/null

const TEXT_OVERLAY: TextOverlay = {
  id: 'ov1', type: 'text', content: 'Oi',
  x: 0, y: 0, rotation: 0, opacity: 1,
  fontSize: 48, fontFamily: 'Arial', color: '#fff', bold: false, italic: false,
}

const IMAGE_OVERLAY: ImageOverlay = {
  id: 'img1', type: 'image', src: 'blob:mock',
  x: 0, y: 0, rotation: 0, opacity: 1, scale: 1,
}

describe('AnimationEditor', () => {
  it('select de tipo está habilitado para overlay de texto', () => {
    render(<AnimationEditor overlay={TEXT_OVERLAY} />)
    expect(screen.getByRole('combobox', { name: /tipo de animação/i })).not.toBeDisabled()
  })

  it('select de tipo está desabilitado para overlay de imagem', () => {
    render(<AnimationEditor overlay={IMAGE_OVERLAY} />)
    expect(screen.getByRole('combobox', { name: /tipo de animação/i })).toBeDisabled()
  })

  it('select de tipo está desabilitado quando overlay é null', () => {
    render(<AnimationEditor overlay={null} />)
    expect(screen.getByRole('combobox', { name: /tipo de animação/i })).toBeDisabled()
  })

  it('exibe as 4 opções de tipo de animação', () => {
    render(<AnimationEditor overlay={TEXT_OVERLAY} />)
    expect(screen.getByRole('option', { name: 'Nenhuma' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Aparecer' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Desaparecer' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Piscante' })).toBeInTheDocument()
  })

  it('campos de tempo estão presentes', () => {
    render(<AnimationEditor overlay={TEXT_OVERLAY} />)
    expect(screen.getByRole('spinbutton', { name: /tempo de início/i })).toBeInTheDocument()
    expect(screen.getByRole('spinbutton', { name: /tempo de fim/i })).toBeInTheDocument()
  })
})
