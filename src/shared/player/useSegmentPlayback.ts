import { useCallback, useEffect, useRef, useState } from 'react'
import type { VideoController } from './useVideoController'
import type { Segment } from '../../types'

/**
 * Reprodução de um trecho já marcado: busca o início, toca e para no fim.
 *
 * A parada mora fora do React. O relógio é o `requestVideoFrameCallback`
 * (DT-020), que não re-renderiza ninguém, e a assinatura só existe enquanto há
 * trecho tocando — parado, o custo continua sendo zero, que é o que o T145
 * mede.
 *
 * O trecho em reprodução é guardado por VALOR, não por índice: a lista é
 * renormalizada a cada inserção (ordena e funde sobreposições), então um índice
 * guardado passaria a apontar para outro trecho.
 */

export interface SegmentPlayback {
  /** Trecho em reprodução, ou `null` quando nada toca. */
  playing: Segment | null
  /** Toca o trecho; clicar no que já está tocando interrompe. */
  toggle: (segment: Segment) => void
}

export function useSegmentPlayback(controller: VideoController): SegmentPlayback {
  const { time, seek, play, pause, isPlaying } = controller
  const [playing, setPlaying] = useState<Segment | null>(null)
  const startedRef = useRef(false)

  useEffect(() => {
    if (!playing) return
    const { end } = playing
    return time.subscribe(() => {
      if (time.get() < end) return
      pause()
      setPlaying(null)
    })
  }, [playing, time, pause])

  // Pausar pelo transporte, pelo teclado ou pelo fim do vídeo encerra a
  // reprodução do trecho — sem isto o botão continuaria oferecendo "parar" com
  // o vídeo já parado. `isPlaying` só vira `true` quando o evento `play` chega,
  // alguns milissegundos depois do clique: daí o `startedRef`, que evita
  // cancelar a reprodução antes mesmo de ela começar.
  useEffect(() => {
    if (!playing) {
      startedRef.current = false
      return
    }
    if (isPlaying) startedRef.current = true
    else if (startedRef.current) setPlaying(null)
  }, [isPlaying, playing])

  const toggle = useCallback(
    (segment: Segment) => {
      if (playing && playing.start === segment.start && playing.end === segment.end) {
        pause()
        setPlaying(null)
        return
      }
      startedRef.current = false
      seek(segment.start)
      setPlaying(segment)
      play()
    },
    [playing, pause, play, seek],
  )

  return { playing, toggle }
}
