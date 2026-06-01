import { render, screen, fireEvent } from '@testing-library/react'
import { createRef } from 'react'
import { RecordingControls } from './RecordingControls'
import { useTextArtStore } from '../store/textArtStore'

// T075 — RecordingControls: slider bitrate, toggle sem áudio, iniciar/parar

vi.mock('../hooks/useMediaRecorder', () => ({
  useMediaRecorder: vi.fn(() => ({
    startRecording: vi.fn(),
    stopRecording: vi.fn(),
  })),
}))

beforeEach(() => {
  useTextArtStore.setState({ overlays: [], selectedOverlayId: null, segments: [], recordingState: 'idle' })
})

describe('RecordingControls', () => {
  it('renderiza slider de bitrate', () => {
    const ref = createRef<HTMLCanvasElement>()
    render(<RecordingControls canvasRef={ref} />)
    expect(screen.getByRole('slider', { name: /bitrate/i })).toBeInTheDocument()
  })

  it('renderiza checkbox sem áudio', () => {
    const ref = createRef<HTMLCanvasElement>()
    render(<RecordingControls canvasRef={ref} />)
    expect(screen.getByRole('checkbox', { name: /sem áudio/i })).toBeInTheDocument()
  })

  it('renderiza botão iniciar gravação quando idle', () => {
    const ref = createRef<HTMLCanvasElement>()
    render(<RecordingControls canvasRef={ref} />)
    expect(screen.getByRole('button', { name: /iniciar gravação/i })).toBeInTheDocument()
  })

  it('renderiza botão parar gravação quando recording', () => {
    useTextArtStore.setState({ recordingState: 'recording' })
    const ref = createRef<HTMLCanvasElement>()
    render(<RecordingControls canvasRef={ref} />)
    expect(screen.getByRole('button', { name: /parar gravação/i })).toBeInTheDocument()
  })

  it('bitrate padrão é 5 Mbps', () => {
    const ref = createRef<HTMLCanvasElement>()
    render(<RecordingControls canvasRef={ref} />)
    const slider = screen.getByRole('slider', { name: /bitrate/i }) as HTMLInputElement
    expect(Number(slider.value)).toBe(5)
  })

  it('alterar bitrate atualiza o valor', () => {
    const ref = createRef<HTMLCanvasElement>()
    render(<RecordingControls canvasRef={ref} />)
    fireEvent.change(screen.getByRole('slider', { name: /bitrate/i }), { target: { value: '15' } })
    expect(screen.getByText(/15 mbps/i)).toBeInTheDocument()
  })
})
