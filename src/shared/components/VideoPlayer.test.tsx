import { render, screen, fireEvent, act } from '@testing-library/react'
import { VideoPlayer } from './VideoPlayer'

function video() {
  return document.querySelector('video') as HTMLVideoElement
}

describe('VideoPlayer', () => {
  beforeEach(() => {
    vi.mocked(HTMLVideoElement.prototype.play).mockClear()
    vi.mocked(HTMLVideoElement.prototype.pause).mockClear()
  })

  // T017 — elemento de vídeo e controles básicos
  it('renderiza elemento <video> com o src correto', () => {
    render(<VideoPlayer url="blob:test-url" />)
    expect(video()).toHaveAttribute('src', 'blob:test-url')
  })

  it('renderiza botão play/pause', () => {
    render(<VideoPlayer url="blob:test" />)
    expect(screen.getByRole('button', { name: /play|pause/i })).toBeInTheDocument()
  })

  it('exibe o tempo atual formatado', () => {
    render(<VideoPlayer url="blob:test" />)
    expect(screen.getByText('00:00.000')).toBeInTheDocument()
  })

  it('clique em play chama video.play()', async () => {
    render(<VideoPlayer url="blob:test" />)
    await act(async () =>
      fireEvent.click(screen.getByRole('button', { name: /play/i })),
    )
    expect(HTMLVideoElement.prototype.play).toHaveBeenCalledTimes(1)
  })

  // T018 — seek bar
  it('renderiza a barra de seek (input range)', () => {
    render(<VideoPlayer url="blob:test" />)
    expect(screen.getByRole('slider')).toBeInTheDocument()
  })

  it('alterar a seek bar atualiza video.currentTime', async () => {
    render(<VideoPlayer url="blob:test" />)
    const vid = video() as HTMLVideoElement

    // O slider tem max={duration}. Com duration=0 o jsdom clipa qualquer valor → seek(0).
    // Precisamos setar duration antes para que max>0 permita seek(30).
    Object.defineProperty(vid, 'duration', { value: 60, configurable: true })
    await act(async () => fireEvent(vid, new Event('durationchange')))

    // Agora o slider tem max=60; currentTime precisa ser gravável nesta instância
    Object.defineProperty(vid, 'currentTime', { value: 0, writable: true, configurable: true })

    fireEvent.change(screen.getByRole('slider'), { target: { value: '30' } })

    expect(vid.currentTime).toBe(30)
  })

  // T019 — mute
  it('renderiza botão de mute', () => {
    render(<VideoPlayer url="blob:test" />)
    expect(screen.getByRole('button', { name: /mute|som/i })).toBeInTheDocument()
  })

  it('clique em mute alterna video.muted', async () => {
    render(<VideoPlayer url="blob:test" />)
    await act(async () =>
      fireEvent.click(screen.getByRole('button', { name: /mute|som/i })),
    )
    expect(video().muted).toBe(true)
  })

  // T021 — frame step
  it('renderiza botões de frame anterior e próximo', () => {
    render(<VideoPlayer url="blob:test" />)
    expect(screen.getByRole('button', { name: /frame anterior|prev/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /próximo frame|next/i })).toBeInTheDocument()
  })

  it('botão próximo frame avança para o centro do próximo frame', () => {
    render(<VideoPlayer url="blob:test" />)
    const vid = video()
    Object.defineProperty(vid, 'currentTime', { value: 1, writable: true, configurable: true })
    Object.defineProperty(vid, 'duration', { value: 60, configurable: true })

    fireEvent.click(screen.getByRole('button', { name: /próximo frame|next/i }))

    // t=1s em 30fps (divisa do frame 30) → centro do frame 31
    expect(vid.currentTime).toBeCloseTo(31.5 / 30, 3)
  })

  // T023 — reprodução reversa
  it('renderiza botão de reprodução reversa', () => {
    render(<VideoPlayer url="blob:test" />)
    expect(screen.getByRole('button', { name: /revers/i })).toBeInTheDocument()
  })

  // T025 — seletor de FPS
  it('renderiza seletor de FPS com opções padrão', () => {
    render(<VideoPlayer url="blob:test" />)
    const select = screen.getByRole('combobox', { name: /fps/i })
    expect(select).toBeInTheDocument()
    expect(screen.getByRole('option', { name: /30/ })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: /24/ })).toBeInTheDocument()
  })

  it('alterar FPS muda o valor do seletor', () => {
    render(<VideoPlayer url="blob:test" />)
    const select = screen.getByRole('combobox', { name: /fps/i }) as HTMLSelectElement
    fireEvent.change(select, { target: { value: '24' } })
    expect(select.value).toBe('24')
  })
})

describe('VideoPlayer — navegação por teclado (setas)', () => {
  it('ArrowRight avança um frame com o vídeo pausado', async () => {
    render(<VideoPlayer url="blob:test" />)
    const vid = video()
    Object.defineProperty(vid, 'duration', { value: 60, configurable: true })
    Object.defineProperty(vid, 'paused', { value: true, configurable: true })
    vid.currentTime = 1

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true, bubbles: true }))
    })

    // fps padrão 30, t=1s (divisa do frame 30) → centro do frame 31
    expect(vid.currentTime).toBeCloseTo(31.5 / 30, 5)
  })

  it('ArrowLeft retrocede um frame com o vídeo pausado', async () => {
    render(<VideoPlayer url="blob:test" />)
    const vid = video()
    Object.defineProperty(vid, 'duration', { value: 60, configurable: true })
    Object.defineProperty(vid, 'paused', { value: true, configurable: true })
    vid.currentTime = 1

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', cancelable: true, bubbles: true }))
    })

    expect(vid.currentTime).toBeCloseTo(29.5 / 30, 5)
  })

  it('setas com o foco no slider de Seek pausam e avançam o frame', async () => {
    render(<VideoPlayer url="blob:test" />)
    const vid = video()
    Object.defineProperty(vid, 'duration', { value: 60, configurable: true })
    Object.defineProperty(vid, 'paused', { value: false, configurable: true })
    const pause = vi.spyOn(vid, 'pause')
    vid.currentTime = 1

    // Cenário real: o usuário clica na barra de seek para buscar o trecho,
    // o foco fica no slider e as setas devem pausar + passo de frame
    const slider = screen.getByRole('slider', { name: 'Seek' })
    await act(async () => {
      slider.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true, bubbles: true }))
    })

    expect(pause).toHaveBeenCalled()
    expect(vid.currentTime).toBeCloseTo(31.5 / 30, 5)
  })

  it('setas com o vídeo em reprodução pausam e já avançam o frame', async () => {
    render(<VideoPlayer url="blob:test" />)
    const vid = video()
    Object.defineProperty(vid, 'duration', { value: 60, configurable: true })
    Object.defineProperty(vid, 'paused', { value: false, configurable: true })
    const pause = vi.spyOn(vid, 'pause')
    vid.currentTime = 1

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true, bubbles: true }))
    })

    expect(pause).toHaveBeenCalled()
    expect(vid.currentTime).toBeCloseTo(31.5 / 30, 5)
  })
})
