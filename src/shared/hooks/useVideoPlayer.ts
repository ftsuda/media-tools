import { useRef, useState, useEffect, useCallback, type RefObject } from 'react'

export interface UseVideoPlayerReturn {
  videoRef: RefObject<HTMLVideoElement | null>
  isPlaying: boolean
  currentTime: number
  duration: number
  isMuted: boolean
  play: () => void
  pause: () => void
  togglePlay: () => void
  seek: (time: number) => void
  toggleMute: () => void
}

export function useVideoPlayer(
  _url: string,
  externalRef?: RefObject<HTMLVideoElement | null>,
): UseVideoPlayerReturn {
  const internalRef = useRef<HTMLVideoElement>(null)
  const videoRef = externalRef ?? internalRef
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [isMuted, setIsMuted] = useState(false)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    const onPlay = () => setIsPlaying(true)
    const onPause = () => setIsPlaying(false)
    const onEnded = () => setIsPlaying(false)
    const onTimeUpdate = () => setCurrentTime(video.currentTime)
    const onDurationChange = () => setDuration(video.duration)

    video.addEventListener('play', onPlay)
    video.addEventListener('pause', onPause)
    video.addEventListener('ended', onEnded)
    video.addEventListener('timeupdate', onTimeUpdate)
    video.addEventListener('durationchange', onDurationChange)

    return () => {
      video.removeEventListener('play', onPlay)
      video.removeEventListener('pause', onPause)
      video.removeEventListener('ended', onEnded)
      video.removeEventListener('timeupdate', onTimeUpdate)
      video.removeEventListener('durationchange', onDurationChange)
    }
  }, [])

  const play = useCallback(() => { videoRef.current?.play() }, [])
  const pause = useCallback(() => { videoRef.current?.pause() }, [])
  const togglePlay = useCallback(() => {
    const video = videoRef.current
    if (!video) return
    isPlaying ? video.pause() : video.play()
  }, [isPlaying])
  const seek = useCallback((time: number) => {
    if (videoRef.current) videoRef.current.currentTime = time
  }, [])
  const toggleMute = useCallback(() => {
    const video = videoRef.current
    if (!video) return
    video.muted = !video.muted
    setIsMuted(video.muted)
  }, [])

  return { videoRef, isPlaying, currentTime, duration, isMuted, play, pause, togglePlay, seek, toggleMute }
}
