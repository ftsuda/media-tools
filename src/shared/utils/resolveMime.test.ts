import { resolveMime } from './resolveMime'

describe('resolveMime — vídeo', () => {
  it.each([
    ['video.mp4', 'video/mp4'],
    ['clip.mov', 'video/quicktime'],
    ['film.webm', 'video/webm'],
    ['movie.mkv', 'video/x-matroska'],
    ['video.avi', 'video/x-msvideo'],
    ['clip.ogv', 'video/ogg'],
    ['video.wmv', 'video/x-ms-wmv'],
    ['movie.flv', 'video/x-flv'],
    ['clip.3gp', 'video/3gpp'],
    ['stream.ts', 'video/mp2t'],
    ['stream.mts', 'video/mp2t'],
  ])('resolve %s → %s', (filename, expected) => {
    expect(resolveMime(filename)).toBe(expected)
  })
})

describe('resolveMime — imagem', () => {
  it.each([
    ['photo.jpg', 'image/jpeg'],
    ['photo.jpeg', 'image/jpeg'],
    ['image.png', 'image/png'],
    ['image.webp', 'image/webp'],
    ['image.gif', 'image/gif'],
    ['image.bmp', 'image/bmp'],
  ])('resolve %s → %s', (filename, expected) => {
    expect(resolveMime(filename)).toBe(expected)
  })
})

describe('resolveMime — casos especiais', () => {
  it('retorna string vazia para extensão desconhecida', () => {
    expect(resolveMime('file.xyz')).toBe('')
  })

  it('é case-insensitive na extensão', () => {
    expect(resolveMime('VIDEO.MP4')).toBe('video/mp4')
    expect(resolveMime('Photo.JPG')).toBe('image/jpeg')
  })

  it('lida com arquivo sem extensão', () => {
    expect(resolveMime('semextensao')).toBe('')
  })
})
