import { Input, BlobSource, ALL_FORMATS } from 'mediabunny'
import type { InputVideoTrack, InputAudioTrack } from 'mediabunny'
import { ExportError } from './types'

/**
 * T115 — Abertura da fonte (DT-016).
 *
 * Concentra tudo o que a exportação precisa saber do arquivo de entrada antes
 * de começar: faixas, resolução, fps real e duração. Falhar aqui é barato;
 * falhar no meio da exportação já custou minutos do usuário — por isso o
 * `canDecode` é consultado logo na abertura.
 */

/** Quando a fonte não permite medir a taxa (faixa sem pacotes suficientes). */
export const FALLBACK_FPS = 30

/** Pacotes amostrados para estimar o fps. Suficiente e barato mesmo em 4K. */
const FPS_SAMPLE_PACKETS = 120

export interface MediaInput {
  readonly videoTrack: InputVideoTrack
  readonly audioTrack: InputAudioTrack | null
  readonly hasAudio: boolean
  /** Largura de exibição, já considerando rotação e pixels não quadrados. */
  readonly width: number
  readonly height: number
  /** Taxa média de quadros da fonte, arredondada a 3 casas (29,97 sobrevive). */
  readonly fps: number
  /**
   * Instante do último quadro da faixa de **vídeo** — não a duração do
   * contêiner, que é o máximo entre as faixas. Quando o áudio termina depois do
   * vídeo, os dois valores diferem, e é este que limita o que dá para exportar.
   */
  readonly duration: number
  readonly sampleRate: number
  readonly numberOfChannels: number
  dispose(): void
}

function asExportError(error: unknown): ExportError {
  if (error instanceof ExportError) return error
  const detail = error instanceof Error ? error.message : String(error)
  return new ExportError(
    'FonteIlegivel',
    `Não foi possível ler o arquivo de vídeo: ${detail}`,
  )
}

export async function openMediaInput(file: Blob): Promise<MediaInput> {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS })

  try {
    const videoTrack = await input.getPrimaryVideoTrack()
    if (!videoTrack) {
      throw new ExportError(
        'FonteIlegivel',
        'O arquivo não tem faixa de vídeo — não há o que exportar.',
      )
    }

    if (!(await videoTrack.canDecode())) {
      const codec = await videoTrack.getCodec()
      throw new ExportError(
        'CodecNaoSuportado',
        `Este navegador não sabe decodificar o vídeo da fonte (codec ${codec ?? 'desconhecido'}).`,
      )
    }

    // A duração vem da FAIXA DE VÍDEO, não do contêiner. `input.computeDuration()`
    // devolve o máximo entre todas as faixas: com o áudio terminando depois do
    // vídeo — coisa corriqueira em arquivos de câmera e de gravação de tela — a
    // linha de tempo ganharia um rabo sem quadro nenhum para preencher, e a
    // saída terminaria congelada ou preta.
    const [codedWidth, codedHeight, rotation, stats, duration] = await Promise.all([
      videoTrack.getSquarePixelWidth(),
      videoTrack.getSquarePixelHeight(),
      videoTrack.getRotation(),
      videoTrack.computePacketStats(FPS_SAMPLE_PACKETS),
      videoTrack.computeDuration(),
    ])

    // Rotação de 90°/270° troca as dimensões de exibição
    const rotated = rotation === 90 || rotation === 270
    const width = rotated ? codedHeight : codedWidth
    const height = rotated ? codedWidth : codedHeight

    const measured = stats.averagePacketRate
    const fps =
      Number.isFinite(measured) && measured > 0
        ? Math.round(measured * 1000) / 1000
        : FALLBACK_FPS

    // Áudio que o navegador não decodifica não impede a exportação: o trecho
    // sai mudo, em vez de a exportação inteira falhar
    const candidate = await input.getPrimaryAudioTrack()
    const audioTrack = candidate && (await candidate.canDecode()) ? candidate : null

    const [sampleRate, numberOfChannels] = audioTrack
      ? await Promise.all([audioTrack.getSampleRate(), audioTrack.getNumberOfChannels()])
      : [0, 0]

    return {
      videoTrack,
      audioTrack,
      hasAudio: audioTrack !== null,
      width,
      height,
      fps,
      duration,
      sampleRate,
      numberOfChannels,
      dispose: () => input.dispose(),
    }
  } catch (error) {
    input.dispose()
    throw asExportError(error)
  }
}
