export type MediaType = 'image' | 'video'

/**
 * Contexto 2D de qualquer canvas. A exportação offline desenha em
 * `OffscreenCanvas`, a pré-visualização em `<canvas>`; o mesmo código de
 * desenho serve aos dois.
 */
export type Canvas2DContext = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

export interface MediaDimensions {
  width: number
  height: number
}

// Frame Extractor
export interface Frame {
  id: string
  time: number
  dataUrl: string
  source: 'auto' | 'manual'
}

// CropLab
export interface CropSelection {
  x: number
  y: number
  width: number
  height: number
}

// CropLab — Storyboard (galeria de recortes para compor um único arquivo)
export interface StoryboardItem {
  id: string
  blob: Blob
  name: string
  width: number
  height: number
  createdAt: number
}

// TextArt — Animações de overlay
export type EnterAnimationType = 'fadeIn' | 'typewriter'
export type LoopAnimationType = 'blink'
export type ExitAnimationType = 'fadeOut'

export interface EnterAnimation {
  type: EnterAnimationType
  startAt: number   // currentTime do vídeo (s) em que a animação começa
  duration: number  // segundos, executa uma vez
}

export interface LoopAnimation {
  type: LoopAnimationType
  duration: number  // segundos por ciclo
}

export interface ExitAnimation {
  type: ExitAnimationType
  startAt: number   // currentTime do vídeo (s) em que a animação começa
  duration: number  // segundos, executa uma vez
}

export interface OverlayAnimation {
  enter?: EnterAnimation
  loop?: LoopAnimation
  exit?: ExitAnimation
}

// TextArt — Overlays
export interface BaseOverlayProps {
  id: string
  x: number
  y: number
  rotation: number
  opacity: number
  // Decoration — optional so existing saved data stays compatible
  strokeColor?: string    // hex color, default '#000000'
  strokeWidth?: number    // 0 = no stroke
  shadowColor?: string    // hex color, default '#000000'
  shadowBlur?: number     // 0 = no shadow
  shadowOffsetX?: number  // canvas units
  shadowOffsetY?: number  // canvas units
  animation?: OverlayAnimation
}

export interface TextOverlay extends BaseOverlayProps {
  type: 'text'
  content: string
  fontSize: number
  fontFamily: string
  color: string
  bold: boolean
  italic: boolean
}

export interface EmojiOverlay extends BaseOverlayProps {
  type: 'emoji'
  emoji: string
  fontSize: number
}

export interface ImageOverlay extends BaseOverlayProps {
  type: 'image'
  src: string
  scale: number
}

export type Overlay = TextOverlay | EmojiOverlay | ImageOverlay
export type OverlayType = Overlay['type']

// TextArt — Segmentos de corte
export interface Segment {
  start: number
  end: number
}

// Omit distribuído sobre union — necessário porque Omit<A|B, K> não distribui por padrão
export type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never

export type OverlayInit = DistributiveOmit<Overlay, 'id'>

// requestVideoFrameCallback é uma API experimental não incluída nos tipos do TypeScript DOM
export interface VideoFrameCallbackMetadata {
  mediaTime: number
  presentationTime: DOMHighResTimeStamp
  expectedDisplayTime: DOMHighResTimeStamp
  width: number
  height: number
}

declare global {
  interface HTMLVideoElement {
    requestVideoFrameCallback(
      callback: (now: DOMHighResTimeStamp, metadata: VideoFrameCallbackMetadata) => void,
    ): number
    cancelVideoFrameCallback(handle: number): void
  }
}
