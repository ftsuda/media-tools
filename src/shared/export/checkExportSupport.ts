import { openMediaInput, type MediaInput } from './openMediaInput'
import { ExportError, type ExportErrorCode } from './types'

/**
 * T123 — Guarda de suporte.
 *
 * Descobrir que o navegador não codifica ou que a fonte não decodifica no
 * meio da exportação custa minutos do usuário. Esta função responde antes de
 * o botão ser habilitado, e devolve o motivo exato da recusa para a interface
 * exibir (T146).
 */

export interface SourceInfo {
  width: number
  height: number
  fps: number
  duration: number
  hasAudio: boolean
}

export interface ExportSupport {
  supported: boolean
  code?: ExportErrorCode
  /** Texto pronto para a interface quando `supported` é false. */
  reason?: string
  /** Dados da fonte quando aceita — evita abrir o arquivo duas vezes. */
  info?: SourceInfo
}

export interface CheckExportSupportDeps {
  open?: (file: Blob) => Promise<MediaInput>
}

function hasWebCodecs(): boolean {
  const globals = globalThis as unknown as Record<string, unknown>
  return typeof globals['VideoDecoder'] === 'function' && typeof globals['VideoEncoder'] === 'function'
}

/**
 * Metade da guarda que não depende de arquivo nenhum.
 *
 * É o que resta a verificar quando a fonte é a imagem estática do TextArt
 * (T129a): não há contêiner a abrir nem codec a decodificar, mas ainda é
 * preciso um codificador para escrever a saída.
 */
export function checkEncoderSupport(): ExportSupport {
  if (hasWebCodecs()) return { supported: true }
  return {
    supported: false,
    code: 'CodecNaoSuportado',
    reason:
      'Este navegador não tem WebCodecs. A exportação de trechos exige Chrome ou Edge atualizados.',
  }
}

export async function checkExportSupport(
  file: Blob,
  deps: CheckExportSupportDeps = {},
): Promise<ExportSupport> {
  const encoder = checkEncoderSupport()
  if (!encoder.supported) return encoder

  const open = deps.open ?? openMediaInput

  let media: MediaInput
  try {
    media = await open(file)
  } catch (error) {
    if (error instanceof ExportError) {
      return { supported: false, code: error.code, reason: error.message }
    }
    const detail = error instanceof Error ? error.message : String(error)
    return { supported: false, code: 'FonteIlegivel', reason: detail }
  }

  try {
    return {
      supported: true,
      info: {
        width: media.width,
        height: media.height,
        fps: media.fps,
        duration: media.duration,
        hasAudio: media.hasAudio,
      },
    }
  } finally {
    media.dispose()
  }
}
