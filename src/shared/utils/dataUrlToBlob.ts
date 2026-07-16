/**
 * Converte uma data URL (ex.: canvas.toDataURL) em bytes + MIME type.
 */
export function dataUrlToBytes(dataUrl: string): { bytes: Uint8Array<ArrayBuffer>; mime: string } {
  const commaIndex = dataUrl.indexOf(',')
  if (!dataUrl.startsWith('data:') || commaIndex === -1) {
    throw new Error('Invalid data URL')
  }

  const header = dataUrl.slice(0, commaIndex)
  const data = dataUrl.slice(commaIndex + 1)
  const mime = header.match(/^data:([^;,]+)/)?.[1] ?? 'application/octet-stream'

  if (/;base64$/i.test(header)) {
    const binary = atob(data)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i)
    }
    return { bytes, mime }
  }

  // Cópia para garantir Uint8Array<ArrayBuffer> (TextEncoder retorna ArrayBufferLike)
  return { bytes: new Uint8Array(new TextEncoder().encode(decodeURIComponent(data))), mime }
}

/**
 * Converte uma data URL (ex.: canvas.toDataURL) em Blob,
 * preservando o MIME type declarado no cabeçalho.
 */
export function dataUrlToBlob(dataUrl: string): Blob {
  const { bytes, mime } = dataUrlToBytes(dataUrl)
  return new Blob([bytes], { type: mime })
}
