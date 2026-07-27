const MIME_PRIORITY = [
  'video/x-matroska;codecs=avc1',
  'video/webm',
  'video/mp4',
]

/**
 * Melhor MIME type suportado pelo MediaRecorder do navegador.
 *
 * Por que Matroska+H.264 primeiro: o encoder de VP8/VP9 por hardware do
 * Chrome 150 falha nesta classe de máquina — o gravador fica preso em
 * "starting", nunca recebe frames e o arquivo sai com ~110 bytes (só o
 * cabeçalho). Pedi-los explicitamente ('video/webm;codecs=vp9,opus')
 * falha SEMPRE; 'video/webm' puro alterna entre software (funciona) e
 * hardware (falha). O caminho H.264 usa outro encoder, que funciona —
 * matriz de codecs verificada empiricamente em Chrome 150.0.7871.125
 * (2026-07-17). O muxer Matroska é o mesmo do WebM (timestamps corretos),
 * ao contrário do muxer MP4, que gera trecho congelado no início.
 * WebM e MP4 ficam como fallback para navegadores sem x-matroska.
 */
export function getSupportedRecorderMime(): string {
  for (const mime of MIME_PRIORITY) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)) {
      return mime
    }
  }
  return 'video/webm'
}

/** Extensão de arquivo adequada ao MIME efetivamente usado na gravação. */
export function recorderFileExtension(mime: string): string {
  if (mime.includes('mp4')) return 'mp4'
  if (mime.includes('matroska')) return 'mkv'
  return 'webm'
}
