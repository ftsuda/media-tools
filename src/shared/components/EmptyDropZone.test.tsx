import { render, screen, fireEvent } from '@testing-library/react'
import { EmptyDropZone } from './EmptyDropZone'

// Fase B — EmptyDropZone: tela de upload compartilhada

describe('EmptyDropZone', () => {
  it('exibe a mensagem e configura o accept do input', () => {
    render(
      <EmptyDropZone
        accept="video/*"
        icon="fa-film"
        message="Arraste um vídeo ou clique para selecionar"
        onFile={vi.fn()}
      />,
    )

    expect(screen.getByText(/arraste um vídeo/i)).toBeInTheDocument()
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    expect(input.accept).toBe('video/*')
  })

  it('chama onFile quando um arquivo é selecionado', () => {
    const onFile = vi.fn()
    render(
      <EmptyDropZone accept="image/*" icon="fa-image" message="Arraste uma imagem" onFile={onFile} />,
    )

    const file = new File(['img'], 'photo.jpg', { type: 'image/jpeg' })
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    fireEvent.change(input, { target: { files: [file] } })

    expect(onFile).toHaveBeenCalledWith(file)
  })
})
