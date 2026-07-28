/**
 * Verificadores de qualidade de um clipe exportado (T107).
 *
 * São funções puras que devolvem a descrição do problema encontrado, ou `null`
 * quando está tudo certo — assim a mesma lógica é testável no Vitest com
 * entradas sintéticas e usada nos testes E2E via `expect(...).toBeNull()`.
 *
 * A entrada vem de `e2e/clipAnalysis.ts`, que decodifica o arquivo baixado no
 * navegador e devolve timestamps e índices de origem lidos dos blocos binários
 * (ver `frameIndex.ts` e DT-022).
 */

/** Diferença máxima entre deltas consecutivos aceita como cadência constante. */
export const CADENCE_TOLERANCE_MS = 1

/** Acima deste múltiplo de 1/fps, o intervalo é um quadro congelado. */
export const FREEZE_FACTOR = 1.5

function formatSeconds(value: number): string {
  return `${(value * 1000).toFixed(1)} ms`
}

/**
 * Todos os quadros espaçados igualmente. É o que falha quando a captura é feita
 * em tempo real: rAF a 60 Hz alimentando um stream de 30 fps produz deltas que
 * oscilam (D03, D04).
 */
export function checkConstantCadence(
  timestamps: number[],
  { toleranceMs = CADENCE_TOLERANCE_MS } = {},
): string | null {
  if (timestamps.length < 3) {
    return `cadência exige ao menos 3 quadros; recebidos ${timestamps.length}`
  }

  const deltas: number[] = []
  for (let i = 1; i < timestamps.length; i++) {
    deltas.push(timestamps[i]! - timestamps[i - 1]!)
  }

  const min = Math.min(...deltas)
  const max = Math.max(...deltas)
  const spreadMs = (max - min) * 1000
  if (spreadMs > toleranceMs) {
    const worst = deltas.indexOf(max)
    return (
      `cadência irregular: deltas entre ${formatSeconds(min)} e ${formatSeconds(max)} ` +
      `(desvio de ${spreadMs.toFixed(1)} ms, tolerância ${toleranceMs} ms); ` +
      `maior intervalo entre os quadros ${worst} e ${worst + 1}`
    )
  }
  return null
}

/**
 * Nenhum intervalo longo demais entre quadros. É a assinatura do buraco de
 * timestamp que `mr.pause()` / `mr.resume()` abre na emenda entre segmentos, e
 * que o player exibe como quadro congelado (D01).
 */
export function checkNoJoinFreeze(
  timestamps: number[],
  fps: number,
  { factor = FREEZE_FACTOR } = {},
): string | null {
  if (fps <= 0) return `fps inválido: ${fps}`
  if (timestamps.length < 2) {
    return `emenda exige ao menos 2 quadros; recebidos ${timestamps.length}`
  }

  const limit = factor / fps
  for (let i = 1; i < timestamps.length; i++) {
    const delta = timestamps[i]! - timestamps[i - 1]!
    if (delta > limit) {
      return (
        `quadro congelado entre os quadros ${i - 1} e ${i}: intervalo de ` +
        `${formatSeconds(delta)}, acima do limite de ${formatSeconds(limit)} ` +
        `(${factor}× o passo de ${fps} fps)`
      )
    }
  }
  return null
}

/**
 * Nenhum quadro da fonte aparece duas vezes seguidas na saída. Captura em tempo
 * real duplica quadros quando o stream amostra o canvas mais rápido que o
 * decodificador entrega (D03).
 */
export function checkNoDuplicateSourceFrames(indices: (number | null)[]): string | null {
  for (let i = 1; i < indices.length; i++) {
    const previous = indices[i - 1]
    const current = indices[i]
    if (previous !== null && current !== null && previous === current) {
      return `quadro de origem ${current} repetido nas posições ${i - 1} e ${i} da saída`
    }
  }
  return null
}

/**
 * Todo quadro da saída teve seu índice de origem lido. Um `null` significa
 * blocos ilegíveis — quadro corrompido, borrado ou fora de enquadramento.
 */
export function checkAllFramesReadable(indices: (number | null)[]): string | null {
  const unreadable = indices.flatMap((v, i) => (v === null ? [i] : []))
  if (unreadable.length > 0) {
    const shown = unreadable.slice(0, 10).join(', ')
    const rest = unreadable.length > 10 ? ` e mais ${unreadable.length - 10}` : ''
    return `${unreadable.length} quadro(s) com índice ilegível: posições ${shown}${rest}`
  }
  return null
}

/**
 * Os quadros da saída avançam sempre para frente na fonte. Segmentos marcados
 * fora de ordem hoje fazem a reprodução saltar para trás (D10).
 */
export function checkMonotonicIndices(indices: (number | null)[]): string | null {
  const readable = indices.flatMap((v, i) => (v === null ? [] : [{ v, i }]))
  for (let k = 1; k < readable.length; k++) {
    const previous = readable[k - 1]!
    const current = readable[k]!
    if (current.v < previous.v) {
      return (
        `salto para trás na fonte: posição ${previous.i} traz o quadro ${previous.v} ` +
        `e a posição ${current.i} traz o quadro ${current.v}`
      )
    }
  }
  return null
}

/**
 * Duração declarada no contêiner bate com a esperada, com tolerância de um
 * quadro. Falha quando o contêiner sai sem duração (D07) ou quando o corte
 * escapa do limite marcado (D02).
 */
export function checkDeclaredDuration(
  declared: number,
  expected: number,
  fps: number,
): string | null {
  if (!Number.isFinite(declared)) {
    return `duração não declarada no contêiner (recebido ${declared})`
  }
  if (fps <= 0) return `fps inválido: ${fps}`

  const tolerance = 1 / fps
  const diff = Math.abs(declared - expected)
  if (diff > tolerance) {
    return (
      `duração declarada de ${declared.toFixed(3)} s, esperada ${expected.toFixed(3)} s ` +
      `(diferença de ${formatSeconds(diff)}, tolerância de 1 quadro = ${formatSeconds(tolerance)})`
    )
  }
  return null
}

/**
 * Os quadros vieram do intervalo pedido da fonte, com tolerância de um quadro
 * em cada ponta.
 */
export function checkIndexRange(
  indices: (number | null)[],
  { from, to }: { from: number; to: number },
): string | null {
  const readable = indices.filter((v): v is number => v !== null)
  if (readable.length === 0) return 'nenhum quadro com índice legível'

  const min = Math.min(...readable)
  const max = Math.max(...readable)
  if (min < from - 1 || max > to + 1) {
    return (
      `quadros fora do trecho pedido: lidos de ${min} a ${max}, ` +
      `esperado de ${from} a ${to} (tolerância de 1 quadro)`
    )
  }
  return null
}
