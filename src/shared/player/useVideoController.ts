import { useRef, useState, useEffect, useCallback, useMemo, type RefObject } from 'react'
import { createTimeSource, type TimeSource } from './timeSource'
import { useFpsDetection } from '../hooks/useFpsDetection'
import { clamp } from '../utils/math'
import type { VideoFrameCallbackMetadata } from '../../types'

/**
 * T133 — Dono do elemento `<video>` (DT-018).
 *
 * Funde `useVideoPlayer`, `useFrameStep`, `useReversePlayback` e
 * `useFpsDetection` num controlador só. Antes cada um deles anexava os próprios
 * listeners ao mesmo elemento, e o fps detectado ficava preso dentro do
 * `VideoPlayer`, sem chegar a quem precisava dele.
 *
 * O relógio é `requestVideoFrameCallback`, não `timeupdate` (DT-020): o
 * `mediaTime` do quadro apresentado, e não uma amostra de 250 ms atrás.
 *
 * Aceita `url: null` — é o caso da imagem estática do TextArt, que não tem
 * elemento de vídeo nenhum mas tem linha de tempo declarada (T129a). Nesse
 * modo `seek` move só o relógio, e não há o que reproduzir.
 */

export interface UseVideoControllerOptions {
  /** URL do vídeo, ou `null` quando a mídia não é vídeo. */
  url: string | null
  /** Duração usada quando não há vídeo — a linha de tempo declarada. */
  fallbackDuration?: number
}

export interface VideoController {
  videoRef: RefObject<HTMLVideoElement | null>
  url: string | null
  /** `false` quando a mídia é uma imagem: não há transporte a oferecer. */
  hasVideo: boolean
  /** Instante corrente. Leia com `usePlayerTime()` ou `time.get()` (DT-020). */
  time: TimeSource
  duration: number
  isPlaying: boolean
  isMuted: boolean
  isReversing: boolean
  /** FPS efetivo: o detectado, ou o escolhido à mão. */
  fps: number
  detectedFps: number | null
  isDetecting: boolean
  setFps: (fps: number) => void
  play: () => void
  pause: () => void
  togglePlay: () => void
  seek: (time: number) => void
  toggleMute: () => void
  stepForward: () => void
  stepBackward: () => void
  toggleReverse: () => void
}

export const DEFAULT_FPS = 30

export function useVideoController({
  url,
  fallbackDuration = 0,
}: UseVideoControllerOptions): VideoController {
  const videoRef = useRef<HTMLVideoElement>(null)
  const timeRef = useRef<TimeSource>(undefined as unknown as TimeSource)
  if (timeRef.current === undefined) timeRef.current = createTimeSource(0)
  const time = timeRef.current

  const [videoDuration, setVideoDuration] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [isReversing, setIsReversing] = useState(false)
  const [fps, setFps] = useState(DEFAULT_FPS)
  const reverseRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const frameHandleRef = useRef(0)

  const { detectedFps, isDetecting } = useFpsDetection(videoRef)
  const hasVideo = url !== null
  const duration = hasVideo ? videoDuration : fallbackDuration

  useEffect(() => {
    if (detectedFps !== null) setFps(detectedFps)
  }, [detectedFps])

  // Relógio: só o quadro apresentado move o tempo. O `seek` abaixo adianta o
  // valor por conta própria, porque o quadro novo só chega alguns
  // milissegundos depois e a barra ficaria arrastando atrás do cursor.
  useEffect(() => {
    const video = videoRef.current
    if (!video || !url) return

    let cancelled = false

    function onFrame(_now: DOMHighResTimeStamp, metadata: VideoFrameCallbackMetadata) {
      if (cancelled) return
      time.set(metadata.mediaTime)
      frameHandleRef.current = video!.requestVideoFrameCallback(onFrame)
    }

    const onPlay = () => setIsPlaying(true)
    const onPause = () => setIsPlaying(false)
    const onEnded = () => setIsPlaying(false)
    const onDurationChange = () => setVideoDuration(Number.isFinite(video.duration) ? video.duration : 0)
    const onLoadedMetadata = () => {
      onDurationChange()
      time.set(video.currentTime)
    }

    video.addEventListener('play', onPlay)
    video.addEventListener('pause', onPause)
    video.addEventListener('ended', onEnded)
    video.addEventListener('durationchange', onDurationChange)
    video.addEventListener('loadedmetadata', onLoadedMetadata)

    // A mídia pode já estar carregada quando o efeito roda
    if (video.readyState >= 1) onLoadedMetadata()
    frameHandleRef.current = video.requestVideoFrameCallback(onFrame)

    return () => {
      cancelled = true
      video.removeEventListener('play', onPlay)
      video.removeEventListener('pause', onPause)
      video.removeEventListener('ended', onEnded)
      video.removeEventListener('durationchange', onDurationChange)
      video.removeEventListener('loadedmetadata', onLoadedMetadata)
      if (frameHandleRef.current) video.cancelVideoFrameCallback(frameHandleRef.current)
    }
  }, [url, time])

  const stopReverse = useCallback(() => {
    if (reverseRef.current !== null) {
      clearInterval(reverseRef.current)
      reverseRef.current = null
    }
    setIsReversing(false)
  }, [])

  useEffect(() => stopReverse, [stopReverse])

  const seek = useCallback(
    (target: number) => {
      const limit = hasVideo ? (videoRef.current?.duration ?? Infinity) : fallbackDuration
      const next = clamp(target, 0, Number.isFinite(limit) && limit > 0 ? limit : target)
      time.set(next)
      if (videoRef.current) videoRef.current.currentTime = next
    },
    [hasVideo, fallbackDuration, time],
  )

  const play = useCallback(() => {
    void videoRef.current?.play()
  }, [])

  const pause = useCallback(() => {
    videoRef.current?.pause()
  }, [])

  const togglePlay = useCallback(() => {
    const video = videoRef.current
    if (!video) return
    if (video.paused) void video.play()
    else video.pause()
  }, [])

  const toggleMute = useCallback(() => {
    const video = videoRef.current
    if (!video) return
    video.muted = !video.muted
    setIsMuted(video.muted)
  }, [])

  // O alvo do passo é o CENTRO do quadro vizinho, não `currentTime ± 1/fps`:
  // somar exatamente 1/fps a um tempo na divisa entre quadros pode cair, por
  // erro de ponto flutuante, um instante antes da divisa seguinte — o vídeo
  // busca mas continua exibindo o mesmo quadro na tela.
  const step = useCallback(
    (direction: 1 | -1) => {
      const video = videoRef.current
      if (!video) return
      video.pause()
      const frame = Math.floor(time.get() * fps)
      seek((frame + direction + 0.5) / fps)
    },
    [fps, seek, time],
  )

  const stepForward = useCallback(() => step(1), [step])
  const stepBackward = useCallback(() => step(-1), [step])

  const toggleReverse = useCallback(() => {
    if (reverseRef.current !== null) {
      stopReverse()
      return
    }
    const video = videoRef.current
    if (!video) return
    video.pause()
    setIsReversing(true)
    reverseRef.current = setInterval(() => {
      const current = time.get()
      if (current <= 0) {
        stopReverse()
        return
      }
      seek(current - 1 / fps)
    }, 1000 / fps)
  }, [fps, seek, stopReverse, time])

  return useMemo(
    () => ({
      videoRef,
      url,
      hasVideo,
      time,
      duration,
      isPlaying,
      isMuted,
      isReversing,
      fps,
      detectedFps,
      isDetecting,
      setFps,
      play,
      pause,
      togglePlay,
      seek,
      toggleMute,
      stepForward,
      stepBackward,
      toggleReverse,
    }),
    [
      url, hasVideo, time, duration, isPlaying, isMuted, isReversing, fps, detectedFps,
      isDetecting, play, pause, togglePlay, seek, toggleMute, stepForward, stepBackward,
      toggleReverse,
    ],
  )
}
