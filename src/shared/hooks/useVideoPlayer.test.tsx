import { render, screen, fireEvent, act } from '@testing-library/react'
import { useVideoPlayer } from './useVideoPlayer'

function Harness({ url = 'blob:test' }: { url?: string }) {
  const h = useVideoPlayer(url)
  return (
    <div>
      <video ref={h.videoRef} data-testid="video" />
      <output data-testid="state">
        {JSON.stringify({
          isPlaying: h.isPlaying,
          currentTime: h.currentTime,
          duration: h.duration,
          isMuted: h.isMuted,
        })}
      </output>
      <button onClick={h.play}>play</button>
      <button onClick={h.pause}>pause</button>
      <button onClick={h.togglePlay}>togglePlay</button>
      <button onClick={() => h.seek(5)}>seek5</button>
      <button onClick={h.toggleMute}>toggleMute</button>
    </div>
  )
}

function state() {
  return JSON.parse(screen.getByTestId('state').textContent ?? '{}') as Record<string, unknown>
}

describe('useVideoPlayer', () => {
  beforeEach(() => {
    vi.mocked(HTMLVideoElement.prototype.play).mockClear()
    vi.mocked(HTMLVideoElement.prototype.pause).mockClear()
  })

  it('initializa com estado padrão correto', () => {
    render(<Harness />)
    expect(state()).toEqual({ isPlaying: false, currentTime: 0, duration: 0, isMuted: false })
  })

  it('chama video.play() ao invocar play()', async () => {
    render(<Harness />)
    await act(async () => fireEvent.click(screen.getByText('play')))
    expect(HTMLVideoElement.prototype.play).toHaveBeenCalledTimes(1)
  })

  it('chama video.pause() ao invocar pause()', () => {
    render(<Harness />)
    fireEvent.click(screen.getByText('pause'))
    expect(HTMLVideoElement.prototype.pause).toHaveBeenCalledTimes(1)
  })

  it('define video.currentTime ao invocar seek(5)', () => {
    render(<Harness />)
    fireEvent.click(screen.getByText('seek5'))
    expect((screen.getByTestId('video') as HTMLVideoElement).currentTime).toBe(5)
  })

  it('atualiza isPlaying para true quando evento play dispara', async () => {
    render(<Harness />)
    await act(async () => fireEvent(screen.getByTestId('video'), new Event('play')))
    expect(state().isPlaying).toBe(true)
  })

  it('atualiza isPlaying para false quando evento pause dispara', async () => {
    render(<Harness />)
    const video = screen.getByTestId('video') as HTMLVideoElement
    await act(async () => fireEvent(video, new Event('play')))
    await act(async () => fireEvent(video, new Event('pause')))
    expect(state().isPlaying).toBe(false)
  })

  it('atualiza currentTime quando timeupdate dispara', async () => {
    render(<Harness />)
    const video = screen.getByTestId('video') as HTMLVideoElement
    Object.defineProperty(video, 'currentTime', { value: 3.5, configurable: true })
    await act(async () => fireEvent(video, new Event('timeupdate')))
    expect(state().currentTime).toBe(3.5)
  })

  it('atualiza duration quando durationchange dispara', async () => {
    render(<Harness />)
    const video = screen.getByTestId('video') as HTMLVideoElement
    Object.defineProperty(video, 'duration', { value: 120, configurable: true })
    await act(async () => fireEvent(video, new Event('durationchange')))
    expect(state().duration).toBe(120)
  })

  it('alterna video.muted ao invocar toggleMute()', async () => {
    render(<Harness />)
    await act(async () => fireEvent.click(screen.getByText('toggleMute')))
    expect(state().isMuted).toBe(true)
    await act(async () => fireEvent.click(screen.getByText('toggleMute')))
    expect(state().isMuted).toBe(false)
  })

  it('togglePlay alterna play/pause', async () => {
    render(<Harness />)
    await act(async () => fireEvent.click(screen.getByText('togglePlay')))
    expect(HTMLVideoElement.prototype.play).toHaveBeenCalledTimes(1)
    await act(async () => fireEvent(screen.getByTestId('video'), new Event('play')))
    await act(async () => fireEvent.click(screen.getByText('togglePlay')))
    expect(HTMLVideoElement.prototype.pause).toHaveBeenCalledTimes(1)
  })
})
