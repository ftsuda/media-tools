import { useCallback, type RefObject } from 'react'
import { clamp } from '../utils/math'

export function useFrameStep(
  videoRef: RefObject<HTMLVideoElement | null>,
  fps: number,
): { stepForward: () => void; stepBackward: () => void } {
  // O alvo do passo é o CENTRO do frame vizinho, não currentTime ± 1/fps:
  // somar exatamente 1/fps a um tempo na divisa entre frames pode cair,
  // por erro de ponto flutuante, um instante antes da divisa seguinte —
  // o vídeo busca mas continua exibindo o mesmo frame na tela.
  const step = useCallback(
    (direction: 1 | -1) => {
      const video = videoRef.current
      if (!video) return
      video.pause()
      const frame = Math.floor(video.currentTime * fps)
      video.currentTime = clamp((frame + direction + 0.5) / fps, 0, video.duration)
    },
    [videoRef, fps],
  )

  const stepForward = useCallback(() => step(1), [step])
  const stepBackward = useCallback(() => step(-1), [step])

  return { stepForward, stepBackward }
}
