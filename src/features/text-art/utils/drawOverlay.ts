import type { Canvas2DContext, Overlay } from '../../../types'

// Resolves the effective opacity and visible content for an overlay given the
// current video time (seconds). All animation phases are keyed to video
// currentTime so behaviour is frame-accurate during both preview and recording.
//
// For image backgrounds (no currentTime), the caller passes performance.now()/1000
// and startAt values will be relative to wall-clock time from page load.
function resolveAnimation(
  overlay: Overlay,
  videoTime: number,
): { opacity: number; visibleContent?: string } {
  const anim = overlay.animation
  if (!anim) return { opacity: overlay.opacity }

  const { enter, loop, exit } = anim

  // ── Before enter starts: invisible ───────────────────────────────────────
  if (enter && videoTime < enter.startAt) {
    return { opacity: 0 }
  }

  // ── During enter ─────────────────────────────────────────────────────────
  if (enter && videoTime < enter.startAt + enter.duration) {
    const progress = (videoTime - enter.startAt) / enter.duration

    if (enter.type === 'fadeIn') {
      return { opacity: progress * overlay.opacity }
    }
    if (enter.type === 'typewriter' && overlay.type === 'text') {
      const len = Math.floor(progress * overlay.content.length)
      return { opacity: overlay.opacity, visibleContent: overlay.content.substring(0, len) }
    }
    return { opacity: overlay.opacity }
  }

  // ── Loop phase ────────────────────────────────────────────────────────────
  let loopOpacity = overlay.opacity
  if (loop) {
    const loopStart = enter ? enter.startAt + enter.duration : 0
    const loopElapsed = Math.max(0, videoTime - loopStart)
    const cycleProgress = (loopElapsed % loop.duration) / loop.duration
    if (loop.type === 'blink') {
      loopOpacity = cycleProgress < 0.5 ? overlay.opacity : 0
    }
  }

  // ── Exit phase (applied on top of loop) ───────────────────────────────────
  if (exit && videoTime >= exit.startAt) {
    const exitProgress = Math.min((videoTime - exit.startAt) / exit.duration, 1)
    if (exit.type === 'fadeOut') {
      return { opacity: (1 - exitProgress) * loopOpacity }
    }
  }

  return { opacity: loopOpacity }
}

const imageCache = new Map<string, HTMLImageElement>()
const imageListeners = new Set<() => void>()

/**
 * T144 — Aviso de que uma imagem de overlay terminou de carregar.
 *
 * O carregamento é assíncrono e não passa por store nenhum: quem desenha só
 * descobre a imagem no desenho seguinte. Enquanto a pré-visualização redesenhava
 * em laço infinito isso se resolvia sozinho; com o desenho sob demanda, é
 * preciso avisar.
 */
export function subscribeImageLoads(listener: () => void): () => void {
  imageListeners.add(listener)
  return () => {
    imageListeners.delete(listener)
  }
}

function getOrLoadImage(src: string): HTMLImageElement | null {
  if (imageCache.has(src)) return imageCache.get(src)!
  const img = new Image()
  img.onload = () => {
    imageCache.set(src, img)
    for (const listener of imageListeners) listener()
  }
  img.src = src
  return null
}

export function getLoadedImage(src: string): HTMLImageElement | null {
  return imageCache.get(src) ?? null
}

function applyShadow(ctx: Canvas2DContext, overlay: Overlay): void {
  const blur = overlay.shadowBlur ?? 5
  const ox = overlay.shadowOffsetX ?? 2
  const oy = overlay.shadowOffsetY ?? 2
  if (blur !== 0 || ox !== 0 || oy !== 0) {
    ctx.shadowColor = overlay.shadowColor ?? '#000000'
    ctx.shadowBlur = blur
    ctx.shadowOffsetX = ox
    ctx.shadowOffsetY = oy
  }
}

export function drawOverlay(
  ctx: Canvas2DContext,
  overlay: Overlay,
  videoTime = 0,
): void {
  const { opacity, visibleContent } = resolveAnimation(overlay, videoTime)

  ctx.save()
  ctx.globalAlpha = opacity

  ctx.translate(overlay.x, overlay.y)
  if (overlay.rotation !== 0) {
    ctx.rotate((overlay.rotation * Math.PI) / 180)
  }

  switch (overlay.type) {
    case 'text': {
      const style = `${overlay.italic ? 'italic ' : ''}${overlay.bold ? 'bold ' : ''}${overlay.fontSize}px ${overlay.fontFamily}`
      ctx.font = style
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'

      const content = visibleContent ?? overlay.content
      const lines = content.split('\n')
      const lineHeight = overlay.fontSize * 1.2

      if ((overlay.strokeWidth ?? 0) > 0) {
        ctx.strokeStyle = overlay.strokeColor ?? '#000000'
        ctx.lineWidth = overlay.strokeWidth!
        ctx.lineJoin = 'round'
        lines.forEach((line, i) => {
          ctx.strokeText(line, 0, (i - (lines.length - 1) / 2) * lineHeight)
        })
      }

      applyShadow(ctx, overlay)
      ctx.fillStyle = overlay.color
      lines.forEach((line, i) => {
        ctx.fillText(line, 0, (i - (lines.length - 1) / 2) * lineHeight)
      })
      break
    }

    case 'emoji': {
      ctx.font = `${overlay.fontSize}px sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'

      if ((overlay.strokeWidth ?? 0) > 0) {
        ctx.strokeStyle = overlay.strokeColor ?? '#000000'
        ctx.lineWidth = overlay.strokeWidth!
        ctx.lineJoin = 'round'
        ctx.strokeText(overlay.emoji, 0, 0)
      }

      applyShadow(ctx, overlay)
      ctx.fillText(overlay.emoji, 0, 0)
      break
    }

    case 'image': {
      const img = getOrLoadImage(overlay.src)
      if (img) {
        const w = img.naturalWidth * overlay.scale
        const h = img.naturalHeight * overlay.scale

        applyShadow(ctx, overlay)
        ctx.drawImage(img, -w / 2, -h / 2, w, h)

        if ((overlay.strokeWidth ?? 0) > 0) {
          ctx.shadowColor = 'transparent'
          ctx.shadowBlur = 0
          ctx.shadowOffsetX = 0
          ctx.shadowOffsetY = 0
          ctx.strokeStyle = overlay.strokeColor ?? '#000000'
          ctx.lineWidth = overlay.strokeWidth!
          ctx.strokeRect(-w / 2, -h / 2, w, h)
        }
      }
      break
    }
  }

  ctx.restore()
}
