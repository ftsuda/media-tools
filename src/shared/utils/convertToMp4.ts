import {
  Input,
  Output,
  Conversion,
  Mp4OutputFormat,
  BufferTarget,
  BlobSource,
  ALL_FORMATS,
} from 'mediabunny'

/**
 * Converte uma gravação (MKV/WebM) para MP4 no próprio navegador.
 *
 * O vídeo H.264 gravado pelo MediaRecorder passa direto para o contêiner
 * MP4 (remux, sem re-encodar — rápido e sem perda). A trilha de áudio é
 * re-encodada para AAC via WebCodecs: players de MP4 raramente aceitam
 * Opus. Gravamos em Matroska porque o muxer MP4 nativo do MediaRecorder
 * gera timestamps deslocados (ver recorderMime.ts).
 */
export async function convertToMp4(recording: Blob): Promise<Blob> {
  const input = new Input({ source: new BlobSource(recording), formats: ALL_FORMATS })
  const target = new BufferTarget()
  const output = new Output({ format: new Mp4OutputFormat(), target })

  const conversion = await Conversion.init({
    input,
    output,
    audio: { codec: 'aac' },
    showWarnings: false,
  })
  await conversion.execute()

  if (!target.buffer) {
    throw new Error('A conversão para MP4 não produziu dados.')
  }
  return new Blob([target.buffer], { type: 'video/mp4' })
}
