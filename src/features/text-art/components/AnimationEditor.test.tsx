import { render, screen, fireEvent } from '@testing-library/react'
import { AnimationEditor } from './AnimationEditor'
import { useTextArtStore } from '../store/textArtStore'
import type { TextOverlay, ImageOverlay } from '../../../types'

// T069 — AnimationEditor: campos habilitados só para texto/emoji; desabilitados para imagem/null
// T129c — cada campo escreve no store, e o editor reflete o que está guardado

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

describe('AnimationEditor — escrita no store (T129c)', () => {
  beforeEach(() => {
    useTextArtStore.setState({
      overlays: [{ ...TEXT_OVERLAY }],
      selectedOverlayId: TEXT_OVERLAY.id,
      segments: [],
    })
  })

  function stored() {
    return useTextArtStore.getState().overlays[0]!.animation
  }

  it('escolher o tipo grava a animação no overlay', () => {
    render(<AnimationEditor overlay={TEXT_OVERLAY} />)

    fireEvent.change(screen.getByRole('combobox', { name: /tipo de animação/i }), {
      target: { value: 'fadeIn' },
    })

    expect(stored()).toEqual({ enter: { type: 'fadeIn', startAt: 0, duration: 3 } })
  })

  it('início e fim escrevem no store', () => {
    const withAnimation: TextOverlay = {
      ...TEXT_OVERLAY,
      animation: { enter: { type: 'fadeIn', startAt: 0, duration: 3 } },
    }
    useTextArtStore.setState({ overlays: [withAnimation] })
    render(<AnimationEditor overlay={withAnimation} />)

    fireEvent.change(screen.getByRole('spinbutton', { name: /tempo de início/i }), {
      target: { value: '1.5' },
    })
    expect(stored()).toEqual({ enter: { type: 'fadeIn', startAt: 1.5, duration: 1.5 } })
  })

  it('"piscante" troca os campos de tempo pelo ciclo', () => {
    const blinking: TextOverlay = {
      ...TEXT_OVERLAY,
      animation: { loop: { type: 'blink', duration: 1 } },
    }
    useTextArtStore.setState({ overlays: [blinking] })
    render(<AnimationEditor overlay={blinking} />)

    expect(screen.queryByRole('spinbutton', { name: /tempo de início/i })).toBeNull()
    fireEvent.change(screen.getByRole('spinbutton', { name: /duração do ciclo/i }), {
      target: { value: '0.4' },
    })
    expect(stored()).toEqual({ loop: { type: 'blink', duration: 0.4 } })
  })

  it('"nenhuma" remove a animação guardada', () => {
    const withAnimation: TextOverlay = {
      ...TEXT_OVERLAY,
      animation: { enter: { type: 'fadeIn', startAt: 1, duration: 1 } },
    }
    useTextArtStore.setState({ overlays: [withAnimation] })
    render(<AnimationEditor overlay={withAnimation} />)

    fireEvent.change(screen.getByRole('combobox', { name: /tipo de animação/i }), {
      target: { value: 'none' },
    })

    expect(stored()).toBeUndefined()
  })

  it('reflete o que já está guardado no overlay', () => {
    const withAnimation: TextOverlay = {
      ...TEXT_OVERLAY,
      animation: { exit: { type: 'fadeOut', startAt: 2, duration: 1 } },
    }
    render(<AnimationEditor overlay={withAnimation} />)

    expect(screen.getByRole('combobox', { name: /tipo de animação/i })).toHaveValue('fadeOut')
    expect(screen.getByRole('spinbutton', { name: /tempo de início/i })).toHaveValue(2)
    expect(screen.getByRole('spinbutton', { name: /tempo de fim/i })).toHaveValue(3)
  })

  it('overlay de imagem não escreve nada', () => {
    useTextArtStore.setState({ overlays: [{ ...IMAGE_OVERLAY }] })
    render(<AnimationEditor overlay={IMAGE_OVERLAY} />)

    expect(screen.getByRole('combobox', { name: /tipo de animação/i })).toBeDisabled()
    expect(useTextArtStore.getState().overlays[0]!.animation).toBeUndefined()
  })
})
