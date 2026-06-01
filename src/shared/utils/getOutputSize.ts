export interface Dimensions {
  width: number
  height: number
}

export type OutputPreset =
  | 'original'
  | { scale: number }
  | { width: number }
  | { height: number }

export function getOutputSize(natural: Dimensions, preset: OutputPreset): Dimensions {
  if (preset === 'original') {
    return { width: natural.width, height: natural.height }
  }

  const ratio = natural.width / natural.height

  if ('scale' in preset) {
    return {
      width: Math.round(natural.width * preset.scale),
      height: Math.round(natural.height * preset.scale),
    }
  }

  if ('width' in preset) {
    return {
      width: preset.width,
      height: Math.round(preset.width / ratio),
    }
  }

  return {
    width: Math.round(preset.height * ratio),
    height: preset.height,
  }
}
