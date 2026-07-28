/**
 * Tipos e erros do núcleo de exportação offline (FASE 11 / DT-015).
 *
 * O módulo `shared/export` não depende de React nem de nenhuma API de
 * gravação em tempo real: recebe um arquivo, decodifica os trechos pedidos e
 * escreve um contêiner novo com timestamps próprios (DT-017).
 */

/** Motivos de recusa que a interface traduz em mensagem para o usuário. */
export type ExportErrorCode =
  /** Nem o codec da fonte nem o de saída podem ser processados por este navegador. */
  | 'CodecNaoSuportado'
  /** O arquivo não pôde ser aberto, ou não tem faixa de vídeo. */
  | 'FonteIlegivel'
  /** O usuário abortou a exportação. */
  | 'Cancelado'
  /**
   * Não sobrou nenhum quadro para exportar. Acrescentado aos três motivos
   * previstos no T124: com a validação de `buildTimeline`, uma lista de
   * trechos degenerados (todos com menos de um quadro) deixa de virar um
   * arquivo vazio e passa a ser recusada antes de abrir o codificador.
   */
  | 'TrechoVazio'

/** Erro tipado da exportação. A interface decide a mensagem a partir de `code`. */
export class ExportError extends Error {
  readonly code: ExportErrorCode

  constructor(code: ExportErrorCode, message: string) {
    super(message)
    this.name = 'ExportError'
    this.code = code
    // Mantém `instanceof` funcionando com o target de compilação atual
    Object.setPrototypeOf(this, ExportError.prototype)
  }
}

export function isExportError(error: unknown): error is ExportError {
  return error instanceof ExportError
}

/**
 * Quadro que o compositor sabe desenhar. É o subconjunto de `VideoSample`
 * (mediabunny) de que a exportação precisa — declarado como contrato próprio
 * para que a orquestração seja testável sem WebCodecs.
 */
export interface DrawableFrame {
  /** Instante do quadro na fonte, em segundos. */
  readonly timestamp: number
  /** Duração do quadro na fonte, em segundos. */
  readonly duration: number
  readonly displayWidth: number
  readonly displayHeight: number
  draw(
    context: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
    dx: number,
    dy: number,
    dWidth?: number,
    dHeight?: number,
  ): void
  /** Libera a memória do quadro decodificado. Obrigatório (T119). */
  close(): void
}

/** Fonte de quadros decodificados — implementada por `VideoSampleSink`. */
export interface VideoSampleStream {
  samples(startTimestamp: number, endTimestamp: number): AsyncIterable<DrawableFrame>
}

/** Destino de quadros codificados — implementado por `CanvasSource`. */
export interface VideoFrameTarget {
  add(timestamp: number, duration: number): Promise<void>
}

/** Trecho de áudio decodificado — o `WrappedAudioBuffer` do mediabunny. */
export interface WrappedAudio {
  buffer: AudioBuffer
  timestamp: number
  duration: number
}

/** Fonte de áudio decodificado — implementada por `AudioBufferSink`. */
export interface AudioBufferStream {
  buffers(startTimestamp: number, endTimestamp: number): AsyncIterable<WrappedAudio>
}

/** Destino de áudio — implementado por `AudioBufferSource`. */
export interface AudioBufferTarget {
  add(buffer: AudioBuffer): Promise<void>
}

/** Progresso da exportação, de 0 a 1. */
export type ProgressCallback = (progress: number) => void
