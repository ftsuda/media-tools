import { render, screen, fireEvent, createEvent } from '@testing-library/react'
import { FileDropZone } from './FileDropZone'

describe('FileDropZone', () => {
  it('renderiza a zona de drop com role button', () => {
    render(<FileDropZone onFile={vi.fn()} />)
    expect(screen.getByRole('button')).toBeInTheDocument()
  })

  it('passa o atributo accept para o input de arquivo', () => {
    const { container } = render(
      <FileDropZone onFile={vi.fn()} accept="video/*" />,
    )
    expect(container.querySelector('input[type="file"]')).toHaveAttribute('accept', 'video/*')
  })

  it('abre o seletor de arquivo ao clicar', () => {
    const { container } = render(<FileDropZone onFile={vi.fn()} />)
    const input = container.querySelector('input[type="file"]') as HTMLInputElement
    const clickSpy = vi.spyOn(input, 'click').mockReturnValue(undefined)

    fireEvent.click(screen.getByRole('button'))

    expect(clickSpy).toHaveBeenCalledTimes(1)
  })

  it('entrega o arquivo via onFile ao selecionar pelo input', () => {
    const onFile = vi.fn()
    const { container } = render(<FileDropZone onFile={onFile} />)
    const input = container.querySelector('input[type="file"]') as HTMLInputElement
    const file = new File([''], 'video.mp4', { type: 'video/mp4' })

    fireEvent.change(input, { target: { files: [file] } })

    expect(onFile).toHaveBeenCalledWith(file)
  })

  it('aplica data-dragging=true durante dragover', () => {
    render(<FileDropZone onFile={vi.fn()} />)
    const zone = screen.getByRole('button')

    fireEvent.dragOver(zone)

    expect(zone).toHaveAttribute('data-dragging', 'true')
  })

  it('remove data-dragging após dragleave', () => {
    render(<FileDropZone onFile={vi.fn()} />)
    const zone = screen.getByRole('button')

    fireEvent.dragOver(zone)
    fireEvent.dragLeave(zone)

    expect(zone).not.toHaveAttribute('data-dragging', 'true')
  })

  it('entrega o arquivo via onFile ao soltar (drop)', () => {
    const onFile = vi.fn()
    render(<FileDropZone onFile={onFile} />)
    const zone = screen.getByRole('button')
    const file = new File(['content'], 'photo.jpg', { type: 'image/jpeg' })

    const dropEvent = createEvent.drop(zone)
    Object.defineProperty(dropEvent, 'dataTransfer', {
      value: { files: [file] },
    })
    fireEvent(zone, dropEvent)

    expect(onFile).toHaveBeenCalledWith(file)
  })

  it('renderiza o children dentro da zona', () => {
    render(
      <FileDropZone onFile={vi.fn()}>
        <span>arraste aqui</span>
      </FileDropZone>,
    )
    expect(screen.getByText('arraste aqui')).toBeInTheDocument()
  })
})
