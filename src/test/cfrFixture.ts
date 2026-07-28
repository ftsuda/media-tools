/**
 * Especificação da fixture determinística usada pelos testes E2E da FASE 10
 * (T104/T105). Fonte única: o `global-setup` gera a partir daqui e os testes
 * conferem contra os mesmos números.
 */

/** Taxa constante — é o que torna a cadência verificável. */
export const CFR_FPS = 25
export const CFR_SECONDS = 4
export const CFR_WIDTH = 320
export const CFR_HEIGHT = 180
export const CFR_FRAMES = CFR_FPS * CFR_SECONDS

export const CFR_FIXTURE = 'cfr-25fps.webm'
export const CFR_AUDIO_FIXTURE = 'cfr-25fps-audio.webm'

/**
 * Mesma faixa de vídeo de 4 s, com **6 s de áudio**. É o arquivo de câmera e de
 * gravação de tela do mundo real, em que a trilha de áudio termina depois da de
 * vídeo — e em que a duração do contêiner (o máximo entre as faixas) não diz
 * onde acaba a imagem.
 */
export const CFR_LONG_AUDIO_FIXTURE = 'cfr-25fps-longaudio.webm'
export const CFR_LONG_AUDIO_SECONDS = 6

/**
 * Mesmos 100 quadros, gravados a **29,97 fps** — a taxa fracionária herdada do
 * NTSC, que é a de praticamente todo vídeo de câmera e de celular. Aqui
 * `1/fps` não é um número redondo, o intervalo entre quadros não fecha com a
 * grade de milissegundos do contêiner e o total de quadros do trecho não é
 * inteiro. É a condição que o relato aponta como causa.
 */
export const CFR_FRACTIONAL_FIXTURE = 'cfr-2997fps.webm'
export const CFR_FRACTIONAL_FPS = 29.97

/**
 * Tons da trilha de áudio, um por degrau. Frequências distantes entre si para
 * que a detecção sobreviva à re-codificação com perdas.
 */
export const TONE_HZ = [220, 262, 294, 330, 349, 392, 440, 494] as const
export const TONE_STEP_SECONDS = 0.5
export const TONE_SAMPLE_RATE = 48000

/** Frequência que a fixture toca no instante `t` da FONTE. */
export function toneAt(t: number): number {
  const step = Math.floor(t / TONE_STEP_SECONDS)
  return TONE_HZ[step % TONE_HZ.length]!
}

/** Distância até o degrau de tom mais próximo — perto da borda a leitura é ambígua. */
export function distanceToToneBoundary(t: number): number {
  const offset = t % TONE_STEP_SECONDS
  return Math.min(offset, TONE_STEP_SECONDS - offset)
}

/** Índice do primeiro e do último quadro de origem de um trecho [start, end). */
export function indexRangeFor(start: number, end: number): { from: number; to: number } {
  return { from: Math.round(start * CFR_FPS), to: Math.round(end * CFR_FPS) - 1 }
}

/** Quantidade de quadros que um trecho [start, end) contém. */
export function frameCountFor(start: number, end: number): number {
  return Math.round((end - start) * CFR_FPS)
}
