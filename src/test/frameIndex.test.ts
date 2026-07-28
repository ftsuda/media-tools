import { describe, it, expect } from 'vitest'
import {
  FRAME_INDEX_BLOCKS,
  MAX_FRAME_INDEX,
  blockRects,
  sampleRects,
  NORMALIZED_BLOCKS,
  NORMALIZED_SAMPLES,
  encodeFrameIndex,
  decodeFrameIndex,
  frameBackground,
} from './frameIndex'

// T104/T106 — codec de índice de quadro das fixtures determinísticas

describe('encodeFrameIndex', () => {
  it('produz um bloco por bit mais o de paridade', () => {
    expect(encodeFrameIndex(0)).toHaveLength(FRAME_INDEX_BLOCKS)
  })

  it('grava os bits do índice em ordem crescente de significância', () => {
    // 5 = 0b0000101 → bits 0 e 2 ligados
    expect(encodeFrameIndex(5).slice(0, 7)).toEqual([
      true, false, true, false, false, false, false,
    ])
  })

  it('fecha a paridade em ímpar', () => {
    for (let i = 0; i <= MAX_FRAME_INDEX; i++) {
      const ones = encodeFrameIndex(i).filter(Boolean).length
      expect(ones % 2, `índice ${i}`).toBe(1)
    }
  })

  it('nunca deixa um quadro todo preto representar um índice', () => {
    // Paridade par permitiria: 0 blocos brancos fecharia, e tela preta —
    // um dos defeitos a detectar — passaria por "quadro 0"
    expect(encodeFrameIndex(0).some(Boolean)).toBe(true)
  })

  it('recusa índice fora da faixa', () => {
    expect(() => encodeFrameIndex(-1)).toThrow(/fora da faixa/)
    expect(() => encodeFrameIndex(MAX_FRAME_INDEX + 1)).toThrow(/fora da faixa/)
    expect(() => encodeFrameIndex(1.5)).toThrow(/fora da faixa/)
  })
})

describe('decodeFrameIndex', () => {
  // Luminâncias como a análise as entrega: média do centro de cada bloco
  function asLuminances(bits: boolean[], white = 255, black = 0): number[] {
    return bits.map((b) => (b ? white : black))
  }

  it('faz ida e volta para todos os índices representáveis', () => {
    for (let i = 0; i <= MAX_FRAME_INDEX; i++) {
      expect(decodeFrameIndex(asLuminances(encodeFrameIndex(i))), `índice ${i}`).toBe(i)
    }
  })

  it('tolera o desvio de luminância que a compressão introduz', () => {
    // Foi exatamente esse desvio que inviabilizou a codificação por cor
    const bits = encodeFrameIndex(99)
    expect(decodeFrameIndex(asLuminances(bits, 231, 17))).toBe(99)
    expect(decodeFrameIndex(asLuminances(bits, 200, 60))).toBe(99)
  })

  it('devolve null quando a paridade não fecha', () => {
    const bits = encodeFrameIndex(42)
    bits[3] = !bits[3]
    expect(decodeFrameIndex(asLuminances(bits))).toBeNull()
  })

  it('devolve null com número errado de blocos', () => {
    expect(decodeFrameIndex([255, 0, 255])).toBeNull()
    expect(decodeFrameIndex([])).toBeNull()
  })

  it('lê o limiar em 128', () => {
    // 1 bloco aceso muda a paridade: 127 é preto, 128 é branco
    const bits = encodeFrameIndex(3)
    expect(decodeFrameIndex(bits.map((b) => (b ? 128 : 127)))).toBe(3)
  })

  it('rejeita quadro degenerado em vez de inventar um índice', () => {
    // Tela preta e tela branca são defeitos observáveis da gravação — precisam
    // sair como ilegíveis, não como índices plausíveis
    expect(decodeFrameIndex(new Array(FRAME_INDEX_BLOCKS).fill(0))).toBeNull()
    expect(decodeFrameIndex(new Array(FRAME_INDEX_BLOCKS).fill(255))).toBeNull()
  })
})

describe('blockRects', () => {
  it('gera um retângulo por bloco, dentro do quadro', () => {
    const rects = blockRects(320, 180)
    expect(rects).toHaveLength(FRAME_INDEX_BLOCKS)
    for (const r of rects) {
      expect(r.x).toBeGreaterThanOrEqual(0)
      expect(r.y).toBeGreaterThanOrEqual(0)
      expect(r.x + r.w).toBeLessThanOrEqual(320)
      expect(r.y + r.h).toBeLessThanOrEqual(180)
    }
  })

  it('não deixa os blocos se tocarem', () => {
    const rects = blockRects(320, 180)
    for (let i = 1; i < rects.length; i++) {
      expect(rects[i]!.x).toBeGreaterThan(rects[i - 1]!.x + rects[i - 1]!.w)
    }
  })

  it('escala com o tamanho do quadro — a exportação pode redimensionar', () => {
    const small = blockRects(320, 180)
    const large = blockRects(1280, 720)
    // Proporcional a menos do arredondamento de cada dimensão
    for (let i = 0; i < small.length; i++) {
      expect(large[i]!.x, `bloco ${i}`).toBeCloseTo(small[i]!.x * 4, -1)
      expect(large[i]!.w, `bloco ${i}`).toBeCloseTo(small[i]!.w * 4, -1)
    }
  })
})

describe('sampleRects', () => {
  it('fica dentro do bloco correspondente, longe das bordas', () => {
    const blocks = blockRects(320, 180)
    const samples = sampleRects(320, 180)
    expect(samples).toHaveLength(blocks.length)
    for (let i = 0; i < blocks.length; i++) {
      const block = blocks[i]!
      const sample = samples[i]!
      expect(sample.x, `bloco ${i}`).toBeGreaterThan(block.x)
      expect(sample.y, `bloco ${i}`).toBeGreaterThan(block.y)
      expect(sample.x + sample.w, `bloco ${i}`).toBeLessThan(block.x + block.w)
      expect(sample.y + sample.h, `bloco ${i}`).toBeLessThan(block.y + block.h)
    }
  })

  it('nunca degenera para tamanho zero em quadros minúsculos', () => {
    for (const sample of sampleRects(16, 9)) {
      expect(sample.w).toBeGreaterThanOrEqual(1)
      expect(sample.h).toBeGreaterThanOrEqual(1)
    }
  })
})

describe('layout normalizado', () => {
  // É esta geometria que atravessa para dentro do page.evaluate do analisador;
  // se ela divergir de blockRects, a leitura do índice lê o lugar errado.
  it('mantém tudo dentro do quadro', () => {
    for (const r of [...NORMALIZED_BLOCKS, ...NORMALIZED_SAMPLES]) {
      expect(r.x).toBeGreaterThanOrEqual(0)
      expect(r.y).toBeGreaterThanOrEqual(0)
      expect(r.x + r.w).toBeLessThanOrEqual(1)
      expect(r.y + r.h).toBeLessThanOrEqual(1)
    }
  })

  it('é a mesma fonte que blockRects e sampleRects convertem', () => {
    expect(blockRects(1000, 1000)[0]).toEqual({
      x: Math.round(NORMALIZED_BLOCKS[0]!.x * 1000),
      y: Math.round(NORMALIZED_BLOCKS[0]!.y * 1000),
      w: Math.round(NORMALIZED_BLOCKS[0]!.w * 1000),
      h: Math.round(NORMALIZED_BLOCKS[0]!.h * 1000),
    })
    expect(sampleRects(1000, 1000)[0]).toEqual({
      x: Math.round(NORMALIZED_SAMPLES[0]!.x * 1000),
      y: Math.round(NORMALIZED_SAMPLES[0]!.y * 1000),
      w: Math.round(NORMALIZED_SAMPLES[0]!.w * 1000),
      h: Math.round(NORMALIZED_SAMPLES[0]!.h * 1000),
    })
  })
})

describe('frameBackground', () => {
  it('varia entre quadros vizinhos', () => {
    expect(frameBackground(0)).not.toBe(frameBackground(1))
  })

  it('mantém luminosidade média — nenhum quadro sai preto', () => {
    for (let i = 0; i < 100; i++) {
      expect(frameBackground(i)).toMatch(/^hsl\(\d+, 70%, 55%\)$/)
    }
  })
})
