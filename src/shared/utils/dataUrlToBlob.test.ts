import { dataUrlToBlob } from './dataUrlToBlob'

// Fase A — dataUrlToBlob: conversão de frames (dataUrl) para Blob enviável

// jsdom não implementa Blob.text() — lê via FileReader
function blobToText(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsText(blob)
  })
}

describe('dataUrlToBlob', () => {
  it('converte data URL base64 preservando o MIME type', async () => {
    // "hello" em base64
    const blob = dataUrlToBlob('data:image/jpeg;base64,aGVsbG8=')

    expect(blob.type).toBe('image/jpeg')
    expect(await blobToText(blob)).toBe('hello')
  })

  it('converte data URL sem base64 (URL-encoded)', async () => {
    const blob = dataUrlToBlob('data:text/plain,ol%C3%A1')

    expect(blob.type).toBe('text/plain')
    expect(await blobToText(blob)).toBe('olá')
  })

  it('usa application/octet-stream quando o MIME está ausente', () => {
    const blob = dataUrlToBlob('data:;base64,aGVsbG8=')
    expect(blob.type).toBe('application/octet-stream')
  })

  it('lança erro para string que não é data URL', () => {
    expect(() => dataUrlToBlob('blob:http://localhost/abc')).toThrow()
    expect(() => dataUrlToBlob('data:image/png')).toThrow()
  })
})
