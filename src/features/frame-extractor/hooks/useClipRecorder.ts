import { useRef } from 'react'
import type { RefObject } from 'react'
import { useFrameExtractorStore } from '../store/frameExtractorStore'
import { downloadBlob } from '../../../shared/utils/download'
import { getSupportedRecorderMime, recorderFileExtension } from '../../../shared/utils/recorderMime'
import { convertToMp4 } from '../../../shared/utils/convertToMp4'

export type ClipOutputFormat = 'auto' | 'mp4'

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

  function startRecording(
    bitrateMbps = 5,
    noAudio = false,
    outputHeight: number | null = null,
    outputFormat: ClipOutputFormat = 'auto',
  ) {
    const video = videoRef.current as CapturableVideo | null
    if (!video || typeof MediaRecorder === 'undefined') return

    const segments = useFrameExtractorStore.getState().segments
    if (segments.length === 0) return

    const capture = video.captureStream ?? video.mozCaptureStream
    if (!capture) return
    const sourceStream = capture.call(video)

    let stream = sourceStream
    let stopDrawLoop: (() => void) | null = null

    // A gravação passa SEMPRE por um canvas (rAF + drawImage), como no
    // TextArt: no Chrome 150, o stream direto de video.captureStream() sem
    // trilha de áudio não entrega frames ao MediaRecorder e o arquivo sai
    // vazio (~110 bytes). Sem upscale, o canvas usa o tamanho nativo do
    // vídeo (cópia 1:1); com upscale, o tamanho alvo.
    // Piso de 240p: a captura de canvas fora do DOM não entrega frames em
    // dimensões muito pequenas (verificado no Chrome 150) — vídeos
    // minúsculos são ampliados para gravar.
    const MIN_RECORD_HEIGHT = 240
    const targetHeight =
      video.videoHeight > 0
        ? Math.max(outputHeight ?? video.videoHeight, MIN_RECORD_HEIGHT)
        : null

    if (targetHeight) {
      const canvas = document.createElement('canvas')
      canvas.height = evenDimension(targetHeight)
      canvas.width = evenDimension(video.videoWidth * (targetHeight / video.videoHeight))
      const ctx = canvas.getContext('2d')
      // jsdom não implementa canvas.captureStream — cai no stream direto
      if (ctx && typeof canvas.captureStream === 'function') {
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
    mr.onstop = async () => {
      const blob = new Blob(chunksRef.current, { type: actualMime })
      releaseStreams()
      releaseRef.current = null
      if (blob.size < 2048) {
        // Encoder não produziu dados (falha de inicialização do navegador):
        // não baixa um arquivo vazio
        useFrameExtractorStore.getState().setRecordingState('idle')
        alert('A gravação falhou: o codificador de vídeo do navegador não produziu dados. Tente novamente — se persistir, reinicie o navegador.')
        return
      }
      if (outputFormat === 'mp4') {
        useFrameExtractorStore.getState().setRecordingState('converting')
        try {
          const mp4 = await convertToMp4(blob)
          downloadBlob(mp4, `${baseName}-trecho.mp4`)
          return
        } catch {
          // Conversão indisponível (ex.: WebCodecs sem AAC) — entrega o
          // arquivo original em vez de perder a gravação
          alert('Não foi possível converter para MP4 neste navegador — o trecho será salvo no formato original.')
        } finally {
          useFrameExtractorStore.getState().setRecordingState('idle')
        }
      } else {
        useFrameExtractorStore.getState().setRecordingState('idle')
      }
      const ext = recorderFileExtension(actualMime)
      downloadBlob(blob, `${baseName}-trecho.${ext}`)
    }
    mr.onerror = () => {
      releaseStreams()
      releaseRef.current = null
      useFrameExtractorStore.getState().setRecordingState('idle')
    }

    mrRef.current = mr
    releaseRef.current = releaseStreams
    useFrameExtractorStore.getState().setRecordingState('recording')

    // Aquecimento do encoder: a inicialização do codificador (sobretudo a
    // PRIMEIRA da sessão do navegador) pode demorar mais que o trecho
    // inteiro — gravações começavam vazias/curtas. Sequência: após o seek
    // inicial, start() com o vídeo ainda pausado (o canvas mostra o quadro
    // inicial do segmento, nada errado entra no arquivo) → quando o
    // encoder confirma em 'onstart', pausa a gravação, dá play e retoma em
    // 'playing'. start() SEM timeslice: o blob completo vem no stop.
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
    // Só é chamado APÓS o seek inicial concluir: com o vídeo já em
    // reprodução ao clicar em gravar, começar antes capturaria quadros da
    // posição antiga do vídeo.
    const onInitialSeeked = () => {
      mr.onstart = beginPlayback
      // Não trava a UI se o encoder nunca confirmar (falha do navegador):
      // segue mesmo assim e o guarda de arquivo vazio avisa o usuário
      warmupTimer = setTimeout(beginPlayback, 4000)
      mr.start()
    }

    // Percorre os segmentos em sequência; para após o último
    let segIdx = 0
    let isSeeking = false

    const onSeekedResume = () => {
      isSeeking = false
      if (mr.state === 'paused') mr.resume()
    }

    const onTimeUpdate = () => {
      // Antes de o gravador iniciar, timeupdates são resquícios da posição
      // antiga do vídeo (pause/seek da preparação) — não podem parar nada
      if (mr.state === 'inactive') return
      if (isSeeking) return
      const seg = segments[segIdx]
      if (video.currentTime >= seg.end) {
        segIdx++
        if (segIdx < segments.length) {
          isSeeking = true
          // Pausa a gravação durante o salto: o stream fica mudo no seek e
          // o MediaRecorder preencheria o intervalo com preto/quadro velho
          if (mr.state === 'recording') mr.pause()
          seekTo(segments[segIdx].start, onSeekedResume)
        } else {
          stopRecording()
        }
      }
    }

    video.addEventListener('timeupdate', onTimeUpdate)
    cleanupRef.current = () => {
      if (warmupTimer !== null) clearTimeout(warmupTimer)
      video.removeEventListener('timeupdate', onTimeUpdate)
      video.removeEventListener('playing', onPlaying)
      video.removeEventListener('seeked', onInitialSeeked)
      video.removeEventListener('seeked', onSeekedResume)
      video.pause()
    }

    // Pausa antes do seek: se o vídeo estiver tocando, quadros da posição
    // atual continuariam fluindo no stream durante a preparação
    video.pause()
    seekTo(segments[0].start, onInitialSeeked)

    // A decisão "precisa de seek?" é tomada ANTES de atribuir currentTime,
    // comparando posições: consultar video.seeking logo após a atribuição
    // não é confiável no Chrome e disparava o fluxo com a posição antiga.
    // Vídeo já na posição (fluxo comum: marcou o início com M) → segue direto.
    function seekTo(target: number, onDone: () => void) {
      if (!video) return
      if (Math.abs(video.currentTime - target) > 0.01) {
        video.currentTime = target
        video.addEventListener('seeked', onDone, { once: true })
      } else {
        onDone()
      }
    }
  }

  return { startRecording, stopRecording }
}
