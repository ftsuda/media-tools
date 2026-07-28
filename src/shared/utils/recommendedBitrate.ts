/**
 * Bitrate recomendado (Mbps) para gravação a ~30fps conforme a altura
 * da saída — valores alinhados às recomendações usuais de publicação web.
 * O usuário pode ajustar manualmente depois; isto é só o ponto de partida.
 */
export function recommendedBitrate(height: number): number {
  if (height <= 0) return 5
  if (height <= 360) return 3
  if (height <= 480) return 4
  if (height <= 720) return 8
  if (height <= 1080) return 12
  return 16
}
