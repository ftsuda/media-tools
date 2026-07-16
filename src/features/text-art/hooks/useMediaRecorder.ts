import { useRef } from 'react'
import type { RefObject } from 'react'
import { useTextArtStore } from '../store/textArtStore'
import { downloadBlob } from '../../../shared/utils/download'
import { getSupportedRecorderMime } from '../../../shared/utils/recorderMime'

type AudioRouting = {
  ctx: AudioContext
  destination: MediaStreamAudioDestinationNode
  videoEl: HTMLVideoElement
}

export function useMediaRecorder(
  canvasRef: RefObject<HTMLCanvasElement | null> | { current: HTMLCanvasElement | null },
  videoRef?: RefObject<HTMLVideoElement | null>,
) {
  const mrRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const cleanupRef = useRef<(() => void) | null>(null)
  const releaseRef = useRef<(() => void) | null>(null)
  // Reused across recordings — createMediaElementSource can only be called once per element
  const audioRoutingRef = useRef<AudioRouting | null>(null)

  function getRecordingAudioTrack(video: HTMLVideoElement): MediaStreamTrack | null {
    const existing = audioRoutingRef.current
    if (existing && existing.videoEl === video) {
      existing.ctx.resume().catch(() => {})
      return existing.destination.stream.getAudioTracks()[0] ?? null
    }
    // Video element changed — release old routing
    if (existing) {
      existing.ctx.close().catch(() => {})
      audioRoutingRef.current = null
    }
    try {
      const ctx = new AudioContext()
      const source = ctx.createMediaElementSource(video)
      const destination = ctx.createMediaStreamDestination()
      // Route to both recording destination and speakers so playback stays audible
      source.connect(destination)
      source.connect(ctx.destination)
      audioRoutingRef.current = { ctx, destination, videoEl: video }
      return destination.stream.getAudioTracks()[0] ?? null
    } catch {
      return null
    }
  }

  function stopRecording() {
    const mr = mrRef.current
    if (!mr) return

    cleanupRef.current?.()
    cleanupRef.current = null

    if (mr.state === 'inactive') {
      // Parou antes de a reprodução começar (seek em andamento):
      // o gravador nunca iniciou, então só libera o stream do canvas
      releaseRef.current?.()
      releaseRef.current = null
      mrRef.current = null
      useTextArtStore.getState().setRecordingState('idle')
      return
    }

    useTextArtStore.getState().setRecordingState('stopping')
    mr.stop()
  }

  function startRecording(bitratesMbps = 5, noAudio = false) {
    const canvas = canvasRef.current
    if (!canvas || typeof MediaRecorder === 'undefined') return

    const stream = canvas.captureStream(30)

    const video = videoRef?.current
    if (video && !noAudio) {
      const audioTrack = getRecordingAudioTrack(video)
      if (audioTrack) stream.addTrack(audioTrack)
    }

    const mimeType = getSupportedRecorderMime()
    let mr: MediaRecorder
    try {
      mr = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: bitratesMbps * 1_000_000,
      })
    } catch {
      try {
        mr = new MediaRecorder(stream, { videoBitsPerSecond: bitratesMbps * 1_000_000 })
      } catch {
        return
      }
    }

    const actualMime = mr.mimeType || mimeType

    chunksRef.current = []
    mr.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data)
    }
    mr.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: actualMime })
      const ext = actualMime.includes('mp4') ? 'mp4' : 'webm'
      downloadBlob(blob, `recording.${ext}`)
      // Stop only the canvas video track; audio routing stays alive for future recordings
      for (const track of stream.getVideoTracks()) track.stop()
      releaseRef.current = null
      useTextArtStore.getState().setRecordingState('idle')
    }
    mr.onerror = () => {
      for (const track of stream.getVideoTracks()) track.stop()
      releaseRef.current = null
      useTextArtStore.getState().setRecordingState('idle')
    }

    mrRef.current = mr
    releaseRef.current = () => {
      for (const track of stream.getVideoTracks()) track.stop()
    }
    useTextArtStore.getState().setRecordingState('recording')

    if (!video) {
      // Sem vídeo (imagem estática): não há seek/reprodução a esperar
      mr.start(100)
    }

    if (video) {
      // O gravador só inicia quando a reprodução de fato começa ('playing'):
      // iniciar antes gravaria o congelamento do seek inicial (decoder frio
      // na primeira execução aparecia como travamento no arquivo)
      const onPlaying = () => {
        if (mr.state === 'inactive') mr.start(100)
      }
      video.addEventListener('playing', onPlaying, { once: true })

      const segments = useTextArtStore.getState().segments

      if (segments.length > 0) {
        let segIdx = 0
        let isSeeking = false

        const onTimeUpdate = () => {
          if (isSeeking) return
          const seg = segments[segIdx]
          if (video.currentTime >= seg.end) {
            segIdx++
            if (segIdx < segments.length) {
              isSeeking = true
              video.currentTime = segments[segIdx].start
              video.addEventListener('seeked', () => { isSeeking = false }, { once: true })
            } else {
              cleanupRef.current?.()
              cleanupRef.current = null
              stopRecording()
            }
          }
        }

        video.addEventListener('timeupdate', onTimeUpdate)
        cleanupRef.current = () => {
          video.removeEventListener('timeupdate', onTimeUpdate)
          video.removeEventListener('playing', onPlaying)
          video.pause()
        }

        video.currentTime = segments[0].start
        video.addEventListener('seeked', () => video.play().catch(() => {}), { once: true })
      } else {
        const onEnded = () => {
          cleanupRef.current?.()
          cleanupRef.current = null
          stopRecording()
        }
        video.addEventListener('ended', onEnded, { once: true })
        cleanupRef.current = () => {
          video.removeEventListener('ended', onEnded)
          video.removeEventListener('playing', onPlaying)
          video.pause()
        }

        video.currentTime = 0
        video.addEventListener('seeked', () => video.play().catch(() => {}), { once: true })
      }
    }
  }

  return { startRecording, stopRecording }
}
