import { useState } from 'react'

const CATEGORIES = [
  {
    label: 'Rostos',
    emojis: ['😀', '😂', '😍', '🤔', '😎', '🥳', '😢', '😡', '🤩', '😴'],
  },
  {
    label: 'Gestos',
    emojis: ['👍', '👎', '👏', '🙌', '🤝', '✌️', '🤞', '💪', '👋', '🫶'],
  },
  {
    label: 'Animais',
    emojis: ['🐶', '🐱', '🐸', '🦊', '🐼', '🦁', '🐨', '🐧', '🦋', '🐙'],
  },
  {
    label: 'Natureza',
    emojis: ['🌸', '🌺', '🌻', '🍀', '🌈', '⭐', '🌙', '☀️', '❄️', '🔥'],
  },
  {
    label: 'Objetos',
    emojis: ['🎵', '🎸', '🎨', '🏆', '💎', '🎁', '🎈', '📷', '🎬', '🎮'],
  },
  {
    label: 'Símbolos',
    emojis: ['❤️', '💙', '💚', '💛', '🧡', '💜', '🖤', '🤍', '💔', '💫'],
  },
] as const

interface EmojiPickerProps {
  onSelect: (emoji: string) => void
}

export function EmojiPicker({ onSelect }: EmojiPickerProps) {
  const [activeCategory, setActiveCategory] = useState(0)

  const current = CATEGORIES[activeCategory]

  return (
    <div className="d-flex flex-column gap-2">
      <div className="btn-group btn-group-sm flex-wrap" role="group" aria-label="Categorias de emoji">
        {CATEGORIES.map(({ label }, i) => (
          <button
            key={label}
            type="button"
            className={`btn btn-outline-secondary${activeCategory === i ? ' active' : ''}`}
            aria-label={label}
            onClick={() => setActiveCategory(i)}
          >
            {label}
          </button>
        ))}
      </div>

      <ul className="d-flex flex-wrap gap-1 list-unstyled mb-0" aria-label="Emojis">
        {current.emojis.map((emoji) => (
          <li key={emoji}>
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary"
              style={{ fontSize: '1.5rem', lineHeight: 1, padding: '0.25rem' }}
              aria-label={emoji}
              onClick={() => onSelect(emoji)}
            >
              {emoji}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
