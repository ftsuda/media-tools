/**
 * Detecção do tom presente em um trecho de áudio (T114).
 *
 * A fixture com áudio toca senos puros de um conjunto conhecido, trocando a
 * cada 0,5 s. Identificar qual tom está soando em cada instante do clipe
 * exportado permite localizar de que ponto da FONTE aquele áudio veio — é o
 * equivalente sonoro dos blocos de índice do vídeo, e é assim que a sincronia
 * A/V vira uma medida em vez de uma impressão.
 *
 * Usa Goertzel em vez de FFT: como só interessam poucas frequências
 * conhecidas, medir a energia de cada candidata é mais simples, mais barato e
 * dispensa qualquer dependência.
 */

/** Abaixo desta energia relativa, o trecho é considerado silêncio. */
export const SILENCE_ENERGY = 1e-4

/**
 * Energia da frequência `hz` no bloco, pelo algoritmo de Goertzel.
 * Normalizada pelo número de amostras para permitir comparação entre blocos.
 */
export function goertzelPower(
  samples: ArrayLike<number>,
  sampleRate: number,
  hz: number,
): number {
  const n = samples.length
  if (n === 0) return 0

  const k = (hz * n) / sampleRate
  const omega = (2 * Math.PI * k) / n
  const coeff = 2 * Math.cos(omega)

  let s1 = 0
  let s2 = 0
  for (let i = 0; i < n; i++) {
    const s0 = samples[i]! + coeff * s1 - s2
    s2 = s1
    s1 = s0
  }

  const power = s1 * s1 + s2 * s2 - coeff * s1 * s2
  return power / (n * n)
}

/**
 * Frequência candidata com maior energia no bloco, ou `null` se o bloco for
 * silêncio — um buraco de áudio precisa aparecer como buraco, não como o tom
 * mais próximo do ruído.
 */
export function dominantTone(
  samples: ArrayLike<number>,
  sampleRate: number,
  candidates: readonly number[],
): number | null {
  if (candidates.length === 0) return null

  let best: number | null = null
  let bestPower = 0
  for (const hz of candidates) {
    const power = goertzelPower(samples, sampleRate, hz)
    if (power > bestPower) {
      bestPower = power
      best = hz
    }
  }

  return bestPower >= SILENCE_ENERGY ? best : null
}

export interface ToneWindow {
  /** Centro da janela, em segundos desde o início do clipe. */
  t: number
  hz: number | null
}

/**
 * Percorre o áudio em janelas e devolve o tom dominante de cada uma.
 * A janela precisa ser bem menor que o degrau de 0,5 s da fixture, e grande o
 * bastante para resolver as frequências candidatas.
 */
export function toneTimeline(
  samples: ArrayLike<number>,
  sampleRate: number,
  candidates: readonly number[],
  { windowSeconds = 0.1, hopSeconds = 0.05 } = {},
): ToneWindow[] {
  const windowSize = Math.round(windowSeconds * sampleRate)
  const hopSize = Math.max(1, Math.round(hopSeconds * sampleRate))
  const out: ToneWindow[] = []

  for (let start = 0; start + windowSize <= samples.length; start += hopSize) {
    const block: number[] = new Array(windowSize)
    for (let i = 0; i < windowSize; i++) block[i] = samples[start + i]!
    out.push({
      t: (start + windowSize / 2) / sampleRate,
      hz: dominantTone(block, sampleRate, candidates),
    })
  }

  return out
}
