import { render, screen, fireEvent } from '@testing-library/react'
import { EmojiPicker } from './EmojiPicker'

// T062 — EmojiPicker: 6 categorias; clique seleciona emoji

describe('EmojiPicker', () => {
  it('renderiza 6 botões de categoria', () => {
    render(<EmojiPicker onSelect={vi.fn()} />)
    const catGroup = screen.getByRole('group', { name: /categorias de emoji/i })
    expect(catGroup.querySelectorAll('button')).toHaveLength(6)
  })

  it('exibe categoria Rostos por padrão', () => {
    render(<EmojiPicker onSelect={vi.fn()} />)
    // First category has emoji 😀
    expect(screen.getByRole('button', { name: '😀' })).toBeInTheDocument()
  })

  it('troca para categoria Animais ao clicar no botão correspondente', () => {
    render(<EmojiPicker onSelect={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Animais' }))
    expect(screen.getByRole('button', { name: '🐶' })).toBeInTheDocument()
    // 😀 não deve mais estar visível
    expect(screen.queryByRole('button', { name: '😀' })).not.toBeInTheDocument()
  })

  it('chama onSelect com o emoji correto ao clicar', () => {
    const onSelect = vi.fn()
    render(<EmojiPicker onSelect={onSelect} />)
    fireEvent.click(screen.getByRole('button', { name: '😀' }))
    expect(onSelect).toHaveBeenCalledWith('😀')
  })

  it('exibe lista de emojis na categoria ativa', () => {
    render(<EmojiPicker onSelect={vi.fn()} />)
    const list = screen.getByRole('list', { name: /emojis/i })
    expect(list.querySelectorAll('li').length).toBeGreaterThan(0)
  })
})
