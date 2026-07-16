export interface ImageAdjustments {
  /** 100 = sem alteração; faixa 0–200 (%) */
  brightness: number
  contrast: number
  saturation: number
}

export const DEFAULT_ADJUSTMENTS: ImageAdjustments = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
}

/**
 * Converte os ajustes em uma string de filtro CSS/canvas
 * (ctx.filter). Retorna 'none' quando não há alteração.
 */
export function buildFilter(adjustments: ImageAdjustments): string {
  const { brightness, contrast, saturation } = adjustments
  if (brightness === 100 && contrast === 100 && saturation === 100) {
    return 'none'
  }
  return `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%)`
}
