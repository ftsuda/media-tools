import { render, screen } from '@testing-library/react'
import { SeekBarWithSegments } from './SeekBarWithSegments'

// T072 — SeekBarWithSegments: barra colorida mostrando segmentos

const SEGMENTS = [{ start: 2, end: 5 }, { start: 7, end: 9 }]

describe('SeekBarWithSegments', () => {
  it('renderiza input range para seek', () => {
    render(
      <SeekBarWithSegments duration={10} currentTime={0} segments={[]} onSeek={vi.fn()} />,
    )
    expect(screen.getByRole('slider', { name: /posição do vídeo/i })).toBeInTheDocument()
  })

  it('renderiza um elemento mark por segmento', () => {
    render(
      <SeekBarWithSegments duration={10} currentTime={0} segments={SEGMENTS} onSeek={vi.fn()} />,
    )
    const marks = screen.getAllByRole('mark')
    expect(marks).toHaveLength(2)
  })

  it('cada segmento tem aria-label descritivo', () => {
    render(
      <SeekBarWithSegments duration={10} currentTime={0} segments={SEGMENTS} onSeek={vi.fn()} />,
    )
    expect(screen.getByRole('mark', { name: 'Segmento 1' })).toBeInTheDocument()
    expect(screen.getByRole('mark', { name: 'Segmento 2' })).toBeInTheDocument()
  })
})
