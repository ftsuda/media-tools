const MIME_PRIORITY = [
  'video/mp4;codecs=avc1,mp4a.40.2',
  'video/mp4',
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
]

/**
 * Melhor MIME type suportado pelo MediaRecorder do navegador,
 * priorizando MP4 (compatibilidade) sobre WebM.
 */
export function getSupportedRecorderMime(): string {
  for (const mime of MIME_PRIORITY) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)) {
      return mime
    }
  }
  return 'video/webm'
}
