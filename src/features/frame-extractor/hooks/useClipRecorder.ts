import { useRef } from 'react'
import type { RefObject } from 'react'
import { useFrameExtractorStore } from '../store/frameExtractorStore'
import { downloadBlob } from '../../../shared/utils/download'
import { getSupportedRecorderMime } from '../../../shared/utils/recorderMime'

// captureStream em HTMLVideoElement ainda não está nos tipos DOM do TypeScript
type CapturableVideo = HTMLVideoElement & {
  captureStream?: () => MediaStream
  mozCaptureStream?: () => MediaStream
}

function evenDimension(value: number): number {
  return Math.max(2, Math.round(value / 2) * 2)
}

/**
 * Grava os trechos (segmentos) marcados no frameExtractorStore reproduzindo
 * o próprio <video> e capturando seu stream com MediaRecorder — adaptação do
 * useMediaRecorder do TextArt, que grava o canvas de overlays.
 * Ao terminar o último segmento, para sozinho e baixa o arquivo.
 *
 * outputHeight: altura alvo da saída (ex.: 720). Quando difere da altura do
 * vídeo, a gravação passa por um canvas redimensionado — o conteúdo é apenas
 * ampliado/reduzido (drawImage), sem reconstrução de detalhes.
 */
export function useClipRecorder(
  videoRef: RefObject<HTMLVideoElement | null>,
  baseName = 'video',
) {
  const mrRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const cleanupRef = useRef<(() => void) | null>(null)
  const releaseRef = useRef<(() => void) | null>(null)

  function stopRecording() {
    const mr = mrRef.current
    if (!mr) return

    cleanupRef.current?.()
    cleanupRef.current = null

    if (mr.state === 'inactive') {
      // Parou antes de a reprodução começar (seek ainda em andamento):
      // o gravador nunca iniciou, então só libera os streams
      releaseRef.current?.()
      releaseRef.current = null
      mrRef.current = null
      useFrameExtractorStore.getState().setRecordingState('idle')
      return
    }

    useFrameExtractorStore.getState().setRecordingState('stopping')
    mr.stop()
  }

  function startRecording(bitrateMbps = 5, noAudio = false, outputHeight: number | null = null) {
    const video = videoRef.current as CapturableVideo | null
    if (!video || typeof MediaRecorder === 'undefined') return

    const segments = useFrameExtractorStore.getState().segments
    if (segments.length === 0) return

    const capture = video.captureStream ?? video.mozCaptureStream
    if (!capture) return
    const sourceStream = capture.call(video)

    let stream = sourceStream
    let stopDrawLoop: (() => void) | null = null

    // Redimensionamento via canvas quando a altura alvo difere da do vídeo
    const targetHeight =
      outputHeight && video.videoHeight > 0 && outputHeight !== video.videoHeight
        ? outputHeight
        : null

    if (targetHeight) {
      const canvas = document.createElement('canvas')
      canvas.height = evenDimension(targetHeight)
      canvas.width = evenDimension(video.videoWidth * (targetHeight / video.videoHeight))
      const ctx = canvas.getContext('2d')
      if (ctx) {
        // Reamostragem de melhor qualidade no redimensionamento (menos serrilhado)
        ctx.imageSmoothingEnabled = true
        ctx.imageSmoothingQuality = 'high'
        const canvasStream = canvas.captureStream(30)
        let rafId = 0
        const draw = () => {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
          rafId = requestAnimationFrame(draw)
        }
        draw()
        stopDrawLoop = () => cancelAnimationFrame(rafId)

        if (!noAudio) {
          for (const track of sourceStream.getAudioTracks()) {
            canvasStream.addTrack(track)
          }
        }
        stream = canvasStream
      }
    }

    if (stream === sourceStream && noAudio) {
      for (const track of stream.getAudioTracks()) {
        stream.removeTrack(track)
        track.stop()
      }
    }

    const mimeType = getSupportedRecorderMime()
    let mr: MediaRecorder
    try {
      mr = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: bitrateMbps * 1_000_000,
      })
    } catch {
      try {
        mr = new MediaRecorder(stream, { videoBitsPerSecond: bitrateMbps * 1_000_000 })
      } catch {
        return
      }
    }

    const actualMime = mr.mimeType || mimeType

    function releaseStreams() {
      stopDrawLoop?.()
      for (const track of stream.getTracks()) track.stop()
      if (stream !== sourceStream) {
        for (const track of sourceStream.getTracks()) track.stop()
      }
    }

    chunksRef.current = []
    mr.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data)
    }
    mr.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: actualMime })
      const ext = actualMime.includes('mp4') ? 'mp4' : 'webm'
      downloadBlob(blob, `${baseName}-trecho.${ext}`)
      releaseStreams()
      releaseRef.current = null
      useFrameExtractorStore.getState().setRecordingState('idle')
    }
    mr.onerror = () => {
      releaseStreams()
      releaseRef.current = null
      useFrameExtractorStore.getState().setRecordingState('idle')
    }

    mrRef.current = mr
    releaseRef.current = releaseStreams
    useFrameExtractorStore.getState().setRecordingState('recording')

    // O gravador só inicia quando a reprodução de fato começa ('playing'):
    // iniciar antes gravaria o congelamento do seek inicial — na primeira
    // execução o decoder está frio e esse warm-up aparecia como travamento.
    const onPlaying = () => {
      if (mr.state === 'inactive') mr.start(100)
    }
    video.addEventListener('playing', onPlaying, { once: true })

    // Percorre os segmentos em sequência; para após o último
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
  }

  return { startRecording, stopRecording }
}
