import { render, screen, fireEvent } from '@testing-library/react'
import { ResolutionPicker } from './ResolutionPicker'

// T039 — ResolutionPicker: presets 320/640/1280/1920/original

describe('ResolutionPicker', () => {
  it('renderiza o select de resolução', () => {
    render(<ResolutionPicker value="original" onChange={() => {}} />)
    expect(screen.getByRole('combobox', { name: /resolução/i })).toBeInTheDocument()
  })

  it('exibe opções para todos os presets', () => {
    render(<ResolutionPicker value="original" onChange={() => {}} />)
    expect(screen.getByRole('option', { name: /original/i })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: /320/i })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: /640/i })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: /1280/i })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: /1920/i })).toBeInTheDocument()
  })

  it('valor padrão exibido é o prop value', () => {
    render(<ResolutionPicker value="original" onChange={() => {}} />)
    const select = screen.getByRole('combobox', { name: /resolução/i }) as HTMLSelectElement
    expect(select.value).toBe('original')
  })

  it('onChange chamado com valor numérico ao selecionar preset px', () => {
    const handleChange = vi.fn()
    render(<ResolutionPicker value="original" onChange={handleChange} />)
    fireEvent.change(screen.getByRole('combobox', { name: /resolução/i }), {
      target: { value: '640' },
    })
    expect(handleChange).toHaveBeenCalledWith(640)
  })

  it('onChange chamado com "original" ao selecionar original', () => {
    const handleChange = vi.fn()
    render(<ResolutionPicker value={640} onChange={handleChange} />)
    fireEvent.change(screen.getByRole('combobox', { name: /resolução/i }), {
      target: { value: 'original' },
    })
    expect(handleChange).toHaveBeenCalledWith('original')
  })
})
