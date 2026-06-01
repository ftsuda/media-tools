import { render } from '@testing-library/react'
import { createRef } from 'react'
import { CropCanvas } from './CropCanvas'

// T044 — CropCanvas: elemento canvas presente, dimensões corretas

describe('CropCanvas', () => {
  it('renderiza elemento canvas', () => {
    const ref = createRef<HTMLCanvasElement>()
    render(<CropCanvas canvasRef={ref} width={800} height={600} />)
    expect(document.querySelector('canvas')).toBeInTheDocument()
  })

  it('canvas tem width e height corretos', () => {
    const ref = createRef<HTMLCanvasElement>()
    render(<CropCanvas canvasRef={ref} width={640} height={480} />)
    const canvas = document.querySelector('canvas') as HTMLCanvasElement
    expect(canvas.width).toBe(640)
    expect(canvas.height).toBe(480)
  })

  it('container tem o tamanho do canvas', () => {
    const ref = createRef<HTMLCanvasElement>()
    const { container } = render(<CropCanvas canvasRef={ref} width={400} height={300} />)
    const wrapper = container.firstChild as HTMLElement
    expect(wrapper).toHaveStyle({ width: '400px', height: '300px' })
  })
})
