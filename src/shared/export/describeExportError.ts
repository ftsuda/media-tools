import { isExportError } from './types'

/**
 * Traduz o erro da exportação na frase que a interface mostra (T124).
 *
 * O núcleo lança erros com código e detalhe técnico; a interface precisa de uma
 * frase que diga o que aconteceu e o que fazer a respeito. Os `alert()` de
 * falha da gravação em tempo real desaparecem com esta função.
 */
export function describeExportError(error: unknown): string {
  if (!isExportError(error)) {
    const detail = error instanceof Error ? error.message : String(error)
    return `A exportação falhou: ${detail}`
  }

  switch (error.code) {
    case 'Cancelado':
      return 'Exportação cancelada.'

    case 'TrechoVazio':
      // A mensagem do núcleo já diz o que fazer
      return error.message

    case 'CodecNaoSuportado':
      return `Este navegador não consegue codificar o trecho: ${error.message}`

    case 'FonteIlegivel':
      return `Não foi possível ler o arquivo de origem: ${error.message}`
  }
}
