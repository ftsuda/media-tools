import { render } from '@testing-library/react'
import { createRef } from 'react'
import { TextArtCanvas } from './TextArtCanvas'

// T057 — TextArtCanvas: canvas montado com ref acessível

describe('TextArtCanvas', () => {
  it('renderiza elemento canvas', () => {
    const ref = createRef<HTMLCanvasElement>()
    render(<TextArtCanvas canvasRef={ref} />)
    expect(document.querySelector('canvas')).toBeInTheDocument()
  })

  it('conecta a ref ao canvas', () => {
    const ref = createRef<HTMLCanvasElement>()
    render(<TextArtCanvas canvasRef={ref} />)
    expect(ref.current).toBeInstanceOf(HTMLCanvasElement)
  })
})
