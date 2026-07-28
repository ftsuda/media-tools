import { describe, it, expect } from 'vitest'
import {
  checkConstantCadence,
  checkNoJoinFreeze,
  checkNoDuplicateSourceFrames,
  checkAllFramesReadable,
  checkMonotonicIndices,
  checkDeclaredDuration,
  checkIndexRange,
} from './clipQuality'

// T107 — cada verificador precisa aceitar uma entrada correta e apontar o
// defeito específico numa entrada sintética defeituosa.

/** Timestamps de `count` quadros a `fps` constante. */
function cfr(count: number, fps = 25): number[] {
  return Array.from({ length: count }, (_, i) => i / fps)
}

describe('checkConstantCadence', () => {
  it('aceita cadência constante', () => {
    expect(checkConstantCadence(cfr(100))).toBeNull()
  })

  it('tolera o ruído de ponto flutuante dos timestamps', () => {
    const ts = cfr(50).map((t, i) => t + (i % 2 === 0 ? 1e-9 : -1e-9))
    expect(checkConstantCadence(ts)).toBeNull()
  })

  it('aponta o desvio e onde ele está', () => {
    const ts = cfr(10)
    // Um quadro atrasado 20 ms — típico de captura em tempo real
    for (let i = 5; i < ts.length; i++) ts[i]! += 0.02
    const problem = checkConstantCadence(ts)
    expect(problem).toMatch(/cadência irregular/)
    expect(problem).toMatch(/quadros 4 e 5/)
  })

  it('respeita a tolerância informada', () => {
    const ts = cfr(10)
    for (let i = 5; i < ts.length; i++) ts[i]! += 0.0005
    expect(checkConstantCadence(ts)).toBeNull()
    expect(checkConstantCadence(ts, { toleranceMs: 0.1 })).toMatch(/cadência irregular/)
  })

  it('recusa amostra curta demais para ter cadência', () => {
    expect(checkConstantCadence([0, 0.04])).toMatch(/ao menos 3 quadros/)
  })
})

describe('checkNoJoinFreeze', () => {
  it('aceita clipe sem buraco', () => {
    expect(checkNoJoinFreeze(cfr(100), 25)).toBeNull()
  })

  it('detecta o congelamento na emenda entre segmentos', () => {
    // Buraco de 800 ms: o gravador ficou pausado durante o seek
    const ts = [...cfr(10), ...cfr(10).map((t) => t + 0.36 + 0.8)]
    const problem = checkNoJoinFreeze(ts, 25)
    expect(problem).toMatch(/quadro congelado entre os quadros 9 e 10/)
    expect(problem).toMatch(/800\.0 ms/)
  })

  it('não confunde jitter pequeno com congelamento', () => {
    const ts = cfr(20)
    ts[10]! += 0.01
    expect(checkNoJoinFreeze(ts, 25)).toBeNull()
  })

  it('recusa fps inválido', () => {
    expect(checkNoJoinFreeze(cfr(10), 0)).toMatch(/fps inválido/)
  })
})

describe('checkNoDuplicateSourceFrames', () => {
  it('aceita índices sem repetição', () => {
    expect(checkNoDuplicateSourceFrames([10, 11, 12, 13])).toBeNull()
  })

  it('aponta o quadro duplicado e as posições', () => {
    expect(checkNoDuplicateSourceFrames([10, 11, 11, 12])).toMatch(
      /quadro de origem 11 repetido nas posições 1 e 2/,
    )
  })

  it('ignora buracos de leitura entre quadros iguais', () => {
    // Sem saber o que havia no meio, não dá para afirmar duplicação
    expect(checkNoDuplicateSourceFrames([10, null, 10])).toBeNull()
  })

  it('aceita repetição não adjacente — é o que a emenda produz legitimamente', () => {
    expect(checkNoDuplicateSourceFrames([10, 11, 30, 31, 11])).toBeNull()
  })
})

describe('checkAllFramesReadable', () => {
  it('aceita todos legíveis', () => {
    expect(checkAllFramesReadable([1, 2, 3])).toBeNull()
  })

  it('lista as posições ilegíveis', () => {
    expect(checkAllFramesReadable([1, null, 3, null])).toMatch(/2 quadro\(s\).*posições 1, 3/)
  })

  it('resume quando há muitas', () => {
    const problem = checkAllFramesReadable(new Array(15).fill(null))
    expect(problem).toMatch(/15 quadro\(s\)/)
    expect(problem).toMatch(/e mais 5/)
  })
})

describe('checkMonotonicIndices', () => {
  it('aceita avanço sempre para frente', () => {
    expect(checkMonotonicIndices([0, 1, 2, 50, 51])).toBeNull()
  })

  it('aponta o salto para trás', () => {
    expect(checkMonotonicIndices([50, 51, 10, 11])).toMatch(
      /posição 1 traz o quadro 51 e a posição 2 traz o quadro 10/,
    )
  })

  it('compara ignorando as leituras falhas', () => {
    expect(checkMonotonicIndices([50, null, 10])).toMatch(/salto para trás/)
  })
})

describe('checkDeclaredDuration', () => {
  it('aceita diferença de menos de um quadro', () => {
    expect(checkDeclaredDuration(3.0, 3.02, 25)).toBeNull()
  })

  it('aponta duração fora da tolerância', () => {
    const problem = checkDeclaredDuration(2.5, 3.0, 25)
    expect(problem).toMatch(/duração declarada de 2\.500 s, esperada 3\.000 s/)
    expect(problem).toMatch(/tolerância de 1 quadro/)
  })

  it('trata contêiner sem duração — o caso da gravação em tempo real (D07)', () => {
    expect(checkDeclaredDuration(Infinity, 3, 25)).toMatch(/duração não declarada/)
    expect(checkDeclaredDuration(NaN, 3, 25)).toMatch(/duração não declarada/)
  })
})

describe('checkIndexRange', () => {
  it('aceita quadros dentro do trecho pedido', () => {
    expect(checkIndexRange([25, 26, 27, 49], { from: 25, to: 49 })).toBeNull()
  })

  it('tolera um quadro em cada ponta', () => {
    expect(checkIndexRange([24, 30, 50], { from: 25, to: 49 })).toBeNull()
  })

  it('aponta conteúdo além do fim marcado — a sobra de 250 ms do timeupdate', () => {
    expect(checkIndexRange([25, 40, 56], { from: 25, to: 49 })).toMatch(
      /quadros fora do trecho pedido: lidos de 25 a 56/,
    )
  })

  it('recusa entrada sem nenhum índice legível', () => {
    expect(checkIndexRange([null, null], { from: 0, to: 10 })).toMatch(/nenhum quadro/)
  })
})
