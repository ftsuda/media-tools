import { useRef } from 'react'
import type { RefObject } from 'react'
import { useTextArtStore } from '../store/textArtStore'
import { downloadBlob } from '../../../shared/utils/download'

const MIME_PRIORITY = [
  'video/mp4;codecs=avc1,mp4a.40.2',
  'video/mp4',
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
]

function getSupportedMime(): string {
  for (const mime of MIME_PRIORITY) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)) {
      return mime
    }
  }
  return 'video/webm'
}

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
    if (!mr || mr.state === 'inactive') return

    cleanupRef.current?.()
    cleanupRef.current = null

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

    const mimeType = getSupportedMime()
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
      useTextArtStore.getState().setRecordingState('idle')
    }
    mr.onerror = () => {
      for (const track of stream.getVideoTracks()) track.stop()
      useTextArtStore.getState().setRecordingState('idle')
    }

    mrRef.current = mr
    useTextArtStore.getState().setRecordingState('recording')
    mr.start(100)

    if (video) {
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
          video.pause()
        }

        video.currentTime = 0
        video.addEventListener('seeked', () => video.play().catch(() => {}), { once: true })
      }
    }
  }

  return { startRecording, stopRecording }
}
