/**
 * Codificação do índice do quadro em blocos binários — base das fixtures de
 * vídeo determinísticas dos testes E2E (T104) e da análise dos clipes
 * exportados (T106).
 *
 * Por que blocos e não cor: a primeira versão gravava o índice na cor do quadro
 * (`r = idx & 0xff`). Um spike mostrou que isso não sobrevive à compressão com
 * perdas — o quadro 50, escrito como rgb(50,100,205), foi relido como
 * rgb(49,100,203). Com passo de 1 por quadro, índices vizinhos ficam
 * indistinguíveis, e o clipe exportado passa por duas gerações de compressão.
 *
 * Blocos chapados de preto ou branco sobrevivem a qualquer quantização: a
 * leitura é um limiar em 128, imune a desvio de alguns níveis. Ver DT-022.
 *
 * O layout é normalizado (frações da largura/altura) para que a leitura
 * funcione mesmo quando a exportação redimensiona a saída.
 */

/** Bits que carregam o índice: 0–127, suficiente para os 100 quadros da fixture. */
export const FRAME_INDEX_BITS = 7

/** Total de blocos desenhados: os bits do índice mais um de paridade. */
export const FRAME_INDEX_BLOCKS = FRAME_INDEX_BITS + 1

/** Maior índice representável. */
export const MAX_FRAME_INDEX = (1 << FRAME_INDEX_BITS) - 1

/** Acima disto o bloco é lido como branco (bit 1). */
export const LUMINANCE_THRESHOLD = 128

export interface BlockRect {
  x: number
  y: number
  w: number
  h: number
}

// Layout normalizado: 8 blocos em linha no topo, ocupando 96% da largura.
const BLOCK_LEFT = 0.02
const BLOCK_PITCH = 0.12
const BLOCK_WIDTH = 0.1
const BLOCK_TOP = 0.05
const BLOCK_HEIGHT = 0.17

function normalize(rects: BlockRect[]): readonly BlockRect[] {
  return Object.freeze(rects.map((r) => Object.freeze(r)))
}

/**
 * Layout dos blocos em frações da largura/altura do quadro. Única fonte da
 * geometria: `blockRects` a converte em pixels no Node, e o analisador a
 * atravessa como dado para a página, que só multiplica e arredonda — nenhuma
 * regra de posicionamento fica duplicada dentro do `page.evaluate`.
 */
export const NORMALIZED_BLOCKS: readonly BlockRect[] = normalize(
  Array.from({ length: FRAME_INDEX_BLOCKS }, (_, i) => ({
    x: BLOCK_LEFT + i * BLOCK_PITCH,
    y: BLOCK_TOP,
    w: BLOCK_WIDTH,
    h: BLOCK_HEIGHT,
  })),
)

/**
 * Região central de cada bloco, usada para amostrar a luminância. Ficar longe
 * da borda evita o sangramento que a compressão produz nas transições.
 */
export const NORMALIZED_SAMPLES: readonly BlockRect[] = normalize(
  NORMALIZED_BLOCKS.map((r) => ({
    x: r.x + r.w / 4,
    y: r.y + r.h / 4,
    w: r.w / 2,
    h: r.h / 2,
  })),
)

function toPixels(rects: readonly BlockRect[], width: number, height: number): BlockRect[] {
  return rects.map((r) => ({
    x: Math.round(r.x * width),
    y: Math.round(r.y * height),
    w: Math.max(1, Math.round(r.w * width)),
    h: Math.max(1, Math.round(r.h * height)),
  }))
}

/**
 * Retângulos dos blocos em pixels, para um quadro de `width` × `height`.
 * O índice do array é o número do bit (0 = menos significativo; o último é a
 * paridade).
 */
export function blockRects(width: number, height: number): BlockRect[] {
  return toPixels(NORMALIZED_BLOCKS, width, height)
}

/** Retângulos de amostragem em pixels, na mesma ordem dos blocos. */
export function sampleRects(width: number, height: number): BlockRect[] {
  return toPixels(NORMALIZED_SAMPLES, width, height)
}

/**
 * Bits a desenhar para um índice: `true` = bloco branco. O último bit fecha a
 * paridade em **ímpar** — com ele, um bloco lido errado é detectado em vez de
 * virar um índice plausível e errado.
 *
 * A paridade é ímpar, e não par, por causa dos quadros degenerados: com
 * paridade par, um quadro inteiramente preto tem zero blocos brancos, fecha a
 * paridade e decodifica como índice 0. Tela preta é um dos defeitos que estes
 * testes precisam detectar — ela não pode se passar por um quadro válido. Com
 * paridade ímpar, tanto o quadro todo preto (0 brancos) quanto o todo branco
 * (8 brancos) são rejeitados como ilegíveis.
 */
export function encodeFrameIndex(index: number): boolean[] {
  if (!Number.isInteger(index) || index < 0 || index > MAX_FRAME_INDEX) {
    throw new Error(`índice de quadro fora da faixa 0–${MAX_FRAME_INDEX}: ${index}`)
  }
  const bits: boolean[] = []
  let ones = 0
  for (let i = 0; i < FRAME_INDEX_BITS; i++) {
    const bit = ((index >> i) & 1) === 1
    if (bit) ones++
    bits.push(bit)
  }
  bits.push(ones % 2 === 0)
  return bits
}

/**
 * Índice a partir das luminâncias médias dos blocos, ou `null` quando a
 * paridade não fecha (quadro ilegível: preto, branco, corrompido ou borrado).
 */
export function decodeFrameIndex(luminances: number[]): number | null {
  if (luminances.length !== FRAME_INDEX_BLOCKS) return null

  const bits = luminances.map((l) => l >= LUMINANCE_THRESHOLD)
  const ones = bits.filter(Boolean).length
  if (ones % 2 !== 1) return null

  let index = 0
  for (let i = 0; i < FRAME_INDEX_BITS; i++) {
    if (bits[i]) index |= 1 << i
  }
  return index
}

/** Cor de fundo do quadro `index` — varia ao longo do clipe e nunca é escura. */
export function frameBackground(index: number): string {
  const hue = (index * 137) % 360
  return `hsl(${hue}, 70%, 55%)`
}
