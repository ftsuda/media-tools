export type AnimationType = 'none' | 'fadeIn' | 'fadeOut' | 'blink'

const BLINK_PERIOD = 1 // seconds

export function calculateOpacity(
  type: AnimationType,
  t: number,
  timeStart: number,
  timeEnd: number,
): number {
  if (t < timeStart || t > timeEnd) return 1
  if (type === 'none') return 1

  const duration = Math.max(timeEnd - timeStart, 0.001)
  const progress = (t - timeStart) / duration

  switch (type) {
    case 'fadeIn':
      return Math.min(1, Math.max(0, progress))
    case 'fadeOut':
      return Math.min(1, Math.max(0, 1 - progress))
    case 'blink': {
      const phase = ((t - timeStart) % BLINK_PERIOD) / BLINK_PERIOD
      return phase < 0.5 ? 1 : 0
    }
    default:
      return 1
  }
}

export function useTextAnimation() {
  return { calculateOpacity }
}
