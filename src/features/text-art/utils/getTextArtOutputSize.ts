export type TextArtSizePreset = 'original' | '75%' | '50%' | '25%' | '1080p' | '720p' | '480p'

export function getTextArtOutputSize(
  naturalWidth: number,
  naturalHeight: number,
  preset: TextArtSizePreset,
): { width: number; height: number } {
  const aspect = naturalWidth / naturalHeight

  switch (preset) {
    case 'original':
      return { width: naturalWidth, height: naturalHeight }
    case '75%':
      return { width: Math.round(naturalWidth * 0.75), height: Math.round(naturalHeight * 0.75) }
    case '50%':
      return { width: Math.round(naturalWidth * 0.5), height: Math.round(naturalHeight * 0.5) }
    case '25%':
      return { width: Math.round(naturalWidth * 0.25), height: Math.round(naturalHeight * 0.25) }
    case '1080p': {
      const h = 1080
      return { width: Math.round(h * aspect), height: h }
    }
    case '720p': {
      const h = 720
      return { width: Math.round(h * aspect), height: h }
    }
    case '480p': {
      const h = 480
      return { width: Math.round(h * aspect), height: h }
    }
  }
}
