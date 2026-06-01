export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export const STANDARD_FPS = [23.976, 24, 25, 29.97, 30, 50, 59.94, 60] as const

export function normalizeFps(rawFps: number): number {
  return STANDARD_FPS.reduce((nearest, fps) =>
    Math.abs(fps - rawFps) < Math.abs(nearest - rawFps) ? fps : nearest,
  )
}
