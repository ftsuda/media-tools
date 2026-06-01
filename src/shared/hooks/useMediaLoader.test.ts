import { renderHook, waitFor, act } from '@testing-library/react'
import { useMediaLoader } from './useMediaLoader'

describe('useMediaLoader', () => {
  beforeEach(() => {
    vi.mocked(URL.createObjectURL).mockClear()
    vi.mocked(URL.createObjectURL).mockReturnValue('blob:http://localhost/mock')
    vi.mocked(URL.revokeObjectURL).mockReset()
  })

  it('retorna null quando file é null', () => {
    const { result } = renderHook(() => useMediaLoader(null))
    expect(result.current).toBeNull()
  })

  it('cria URL para o arquivo fornecido', async () => {
    const file = new File([''], 'clip.mp4', { type: 'video/mp4' })
    const { result } = renderHook(() => useMediaLoader(file))

    await waitFor(() => expect(result.current).not.toBeNull())

    expect(URL.createObjectURL).toHaveBeenCalledWith(file)
    expect(result.current?.url).toBe('blob:http://localhost/mock')
  })

  it('identifica corretamente o tipo vídeo', async () => {
    const file = new File([''], 'clip.mp4', { type: 'video/mp4' })
    const { result } = renderHook(() => useMediaLoader(file))

    await waitFor(() => expect(result.current).not.toBeNull())
    expect(result.current?.type).toBe('video')
  })

  it('identifica corretamente o tipo imagem', async () => {
    const file = new File([''], 'photo.jpg', { type: 'image/jpeg' })
    const { result } = renderHook(() => useMediaLoader(file))

    await waitFor(() => expect(result.current).not.toBeNull())
    expect(result.current?.type).toBe('image')
  })

  it('expõe o nome do arquivo', async () => {
    const file = new File([''], 'meu-video.webm', { type: 'video/webm' })
    const { result } = renderHook(() => useMediaLoader(file))

    await waitFor(() => expect(result.current).not.toBeNull())
    expect(result.current?.name).toBe('meu-video.webm')
  })

  it('revoke() chama URL.revokeObjectURL com a URL correta', async () => {
    const file = new File([''], 'clip.mp4', { type: 'video/mp4' })
    const { result } = renderHook(() => useMediaLoader(file))

    await waitFor(() => expect(result.current).not.toBeNull())

    act(() => result.current!.revoke())

    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:http://localhost/mock')
  })

  it('revoga a URL anterior ao receber novo arquivo', async () => {
    const file1 = new File([''], 'a.mp4', { type: 'video/mp4' })
    const file2 = new File([''], 'b.mp4', { type: 'video/mp4' })

    const { rerender } = renderHook(({ f }) => useMediaLoader(f), {
      initialProps: { f: file1 as File | null },
    })
    await waitFor(() => expect(URL.createObjectURL).toHaveBeenCalledTimes(1))

    rerender({ f: file2 })
    await waitFor(() => expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:http://localhost/mock'))
  })
})
