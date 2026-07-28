import { useEffect, useRef, useState } from 'react'
import {
  checkEncoderSupport,
  checkExportSupport,
  type ExportSupport,
  type SourceInfo,
} from './checkExportSupport'
import type { ExportErrorCode } from './types'

/**
 * T146 — A guarda de suporte ligada à interface.
 *
 * O `checkExportSupport` existe e é testado desde a FASE 11, mas ninguém o
 * chamava: uma fonte que o `VideoDecoder` recusasse só se revelava no meio da
 * exportação, depois de o usuário marcar os trechos e escolher o formato. O
 * DT-021 prometeu o contrário — recusa explícita no momento de carregar o
 * arquivo, que é o que justifica não haver caminho alternativo.
 *
 * Enquanto a verificação corre, o botão **não** é desabilitado. Bloquear por
 * precaução trocaria uma recusa rara por uma espera em todo carregamento; se o
 * clique chegar antes da resposta, o caminho antigo continua valendo e a falha
 * sai com a mensagem tipada de `describeExportError`.
 */

/**
 * Recusas **definitivas**: nada em uma segunda tentativa muda a resposta, então
 * elas bloqueiam o botão. `CodecNaoSuportado` é isso — o navegador não ganha um
 * decodificador entre um clique e outro.
 *
 * `FonteIlegivel` fica de fora de propósito. A verificação abre o arquivo uma
 * vez e guarda o resultado; se essa leitura falhar por algo passageiro, tratá-la
 * como definitiva **bloquearia a exportação para sempre**, sem nem oferecer uma
 * nova tentativa. O aviso continua aparecendo, o botão continua clicável, e uma
 * fonte de fato ilegível falha na exportação com a mesma mensagem tipada — que
 * era exatamente o comportamento anterior ao T146, e não é pior que ele.
 */
const DEFINITIVE_REFUSALS: readonly ExportErrorCode[] = ['CodecNaoSuportado']

export interface UseExportSupportReturn {
  /** `false` só para recusa **definitiva** — é o que desabilita o botão. */
  supported: boolean
  /** `true` enquanto a fonte está sendo aberta para verificação. */
  checking: boolean
  /** Motivo de qualquer recusa, definitiva ou não; `null` quando não há. */
  reason: string | null
  /** Dados da fonte quando aceita — evita reabrir o arquivo. */
  info: SourceInfo | null
}

export function useExportSupport(
  file: Blob | null,
  check: (file: Blob) => Promise<ExportSupport> = checkExportSupport,
): UseExportSupportReturn {
  const [result, setResult] = useState<ExportSupport | null>(null)
  const [checking, setChecking] = useState(false)
  // Uma verificação por arquivo, mesmo que o efeito rode duas vezes. Em
  // desenvolvimento o `StrictMode` monta, desmonta e monta de novo: sem isto,
  // dois `Input` do mediabunny leriam o mesmo arquivo ao mesmo tempo — trabalho
  // dobrado e uma corrida sobre a mesma fonte
  const pendingRef = useRef<{ file: Blob; promise: Promise<ExportSupport> } | null>(null)

  useEffect(() => {
    // Sem arquivo a mídia é a imagem estática do TextArt: não há fonte a
    // decodificar, mas o codificador continua sendo exigido
    if (!file) {
      setResult(checkEncoderSupport())
      setChecking(false)
      return
    }

    let cancelled = false
    setChecking(true)

    const reused = pendingRef.current?.file === file ? pendingRef.current.promise : null
    const promise = reused ?? check(file)
    if (!reused) pendingRef.current = { file, promise }

    promise
      .then((support) => {
        if (cancelled) return
        setResult(support)
        setChecking(false)
      })
      .catch(() => {
        // `checkExportSupport` já traduz as falhas que conhece; o que escapar
        // daqui é desconhecido, e desconhecido não é motivo para recusar
        if (cancelled) return
        setResult(null)
        setChecking(false)
      })

    return () => {
      cancelled = true
    }
  }, [file, check])

  const refused = result !== null && !result.supported
  const definitive = refused && DEFINITIVE_REFUSALS.includes(result.code!)

  return {
    supported: !definitive,
    checking,
    reason: refused ? (result.reason ?? null) : null,
    info: result?.info ?? null,
  }
}
