import { useRef } from 'react'
import type { RefObject } from 'react'
import { useTextArtStore } from '../store/textArtStore'
import { downloadBlob } from '../../../shared/utils/download'
import { getSupportedRecorderMime, recorderFileExtension } from '../../../shared/utils/recorderMime'
import { convertToMp4 } from '../../../shared/utils/convertToMp4'

export type RecordingOutputFormat = 'auto' | 'mp4'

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

  function startRecording(
    bitratesMbps = 5,
    noAudio = false,
    outputFormat: RecordingOutputFormat = 'auto',
  ) {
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
    mr.onstop = async () => {
      const blob = new Blob(chunksRef.current, { type: actualMime })
      // Stop only the canvas video track; audio routing stays alive for future recordings
      for (const track of stream.getVideoTracks()) track.stop()
      releaseRef.current = null
      if (blob.size < 2048) {
        // Encoder não produziu dados (falha de inicialização do navegador)
        useTextArtStore.getState().setRecordingState('idle')
        alert('A gravação falhou: o codificador de vídeo do navegador não produziu dados. Tente novamente — se persistir, reinicie o navegador.')
        return
      }
      if (outputFormat === 'mp4') {
        useTextArtStore.getState().setRecordingState('converting')
        try {
          const mp4 = await convertToMp4(blob)
          downloadBlob(mp4, 'recording.mp4')
          return
        } catch {
          alert('Não foi possível converter para MP4 neste navegador — a gravação será salva no formato original.')
        } finally {
          useTextArtStore.getState().setRecordingState('idle')
        }
      } else {
        useTextArtStore.getState().setRecordingState('idle')
      }
      const ext = recorderFileExtension(actualMime)
      downloadBlob(blob, `recording.${ext}`)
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
      // Sem vídeo (imagem estática): não há seek/reprodução a esperar.
      // start() sem timeslice — com MP4 os chunks fatiados podem gerar
      // arquivo em que só o primeiro fragmento reproduz.
      mr.start()
    }

    if (video) {
      // Aquecimento do encoder: a inicialização do codificador (sobretudo
      // a PRIMEIRA da sessão) pode demorar mais que o trecho inteiro e a
      // gravação sairia vazia. Após o seek inicial: start() com o vídeo
      // pausado (o canvas mostra o quadro inicial) → 'onstart' confirma o
      // encoder pronto → pausa a gravação, dá play e retoma em 'playing'.
      let warmupTimer: ReturnType<typeof setTimeout> | null = null
      let playbackStarted = false
      const beginPlayback = () => {
        if (playbackStarted) return
        playbackStarted = true
        if (warmupTimer !== null) clearTimeout(warmupTimer)
        if (mr.state === 'recording') mr.pause()
        video.addEventListener('playing', onPlaying, { once: true })
        video.play().catch(() => {})
      }
      const onPlaying = () => {
        if (mr.state === 'paused') mr.resume()
        else if (mr.state === 'inactive') mr.start()
      }

      // Chamado só APÓS o seek inicial: com o vídeo já em reprodução,
      // começar antes capturaria o canvas com o quadro da posição antiga
      const onInitialSeeked = () => {
        mr.onstart = beginPlayback
        // Não trava a UI se o encoder nunca confirmar — segue mesmo assim
        // e o guarda de arquivo vazio avisa o usuário
        warmupTimer = setTimeout(beginPlayback, 4000)
        mr.start()
      }
      const clearWarmup = () => {
        if (warmupTimer !== null) clearTimeout(warmupTimer)
      }

      // Decide "precisa de seek?" ANTES de atribuir currentTime: consultar
      // video.seeking após a atribuição não é confiável no Chrome. Vídeo já
      // na posição → segue direto (não haveria 'seeked')
      const seekTo = (target: number, onDone: () => void) => {
        if (Math.abs(video.currentTime - target) > 0.01) {
          video.currentTime = target
          video.addEventListener('seeked', onDone, { once: true })
        } else {
          onDone()
        }
      }

      const segments = useTextArtStore.getState().segments

      if (segments.length > 0) {
        let segIdx = 0
        let isSeeking = false

        const onSeekedResume = () => {
          isSeeking = false
          if (mr.state === 'paused') mr.resume()
        }

        const onTimeUpdate = () => {
          // Timeupdates anteriores ao início do gravador vêm da posição
          // antiga do vídeo — não podem encerrar/pular nada
          if (mr.state === 'inactive') return
          if (isSeeking) return
          const seg = segments[segIdx]
          if (video.currentTime >= seg.end) {
            segIdx++
            if (segIdx < segments.length) {
              isSeeking = true
              // Pausa a gravação durante o salto entre segmentos — o canvas
              // ainda mostra o quadro antigo enquanto o seek não conclui
              if (mr.state === 'recording') mr.pause()
              seekTo(segments[segIdx].start, onSeekedResume)
            } else {
              cleanupRef.current?.()
              cleanupRef.current = null
              stopRecording()
            }
          }
        }

        video.addEventListener('timeupdate', onTimeUpdate)
        cleanupRef.current = () => {
          clearWarmup()
          video.removeEventListener('timeupdate', onTimeUpdate)
          video.removeEventListener('playing', onPlaying)
          video.removeEventListener('seeked', onInitialSeeked)
          video.removeEventListener('seeked', onSeekedResume)
          video.pause()
        }

        video.pause()
        seekTo(segments[0].start, onInitialSeeked)
      } else {
        const onEnded = () => {
          cleanupRef.current?.()
          cleanupRef.current = null
          stopRecording()
        }
        video.addEventListener('ended', onEnded, { once: true })
        cleanupRef.current = () => {
          clearWarmup()
          video.removeEventListener('ended', onEnded)
          video.removeEventListener('playing', onPlaying)
          video.removeEventListener('seeked', onInitialSeeked)
          video.pause()
        }

        video.pause()
        seekTo(0, onInitialSeeked)
      }
    }
  }

  return { startRecording, stopRecording }
}
