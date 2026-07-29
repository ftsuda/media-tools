import { describe, it, expect } from 'vitest'
import { canvasDisplayStyle } from './canvasDisplayStyle'

// T155 — o canvas passa a ocupar a largura da coluna em vez de ficar no tamanho
// do arquivo com a largura sobrando ao lado.

const MAX = '52vh'

describe('canvasDisplayStyle', () => {
  it('com zoom 1 ocupa a largura, limitado pela altura máxima', () => {
    const style = canvasDisplayStyle({ aspect: 16 / 9, fit: { w: 0, h: 0 }, zoom: 1, maxHeight: MAX })

    expect(style.width).toBe(`min(100%, calc(52vh * ${16 / 9}))`)
    // A proporção vem do bitmap, não de uma altura declarada: não há como distorcer
    expect(style.height).toBe('auto')
  })

  // O segundo termo do `min` é o que segura a altura: uma mídia bem larga
  // ocuparia a coluna inteira e estouraria a janela sem ele
  it('mídia larga tem a largura limitada pela altura máxima', () => {
    const largo = canvasDisplayStyle({ aspect: 4, fit: { w: 0, h: 0 }, zoom: 1, maxHeight: MAX })
    const estreito = canvasDisplayStyle({ aspect: 0.5, fit: { w: 0, h: 0 }, zoom: 1, maxHeight: MAX })

    expect(largo.width).toBe('min(100%, calc(52vh * 4))')
    expect(estreito.width).toBe('min(100%, calc(52vh * 0.5))')
  })

  it('sem a proporção medida, volta a só encolher', () => {
    const style = canvasDisplayStyle({ aspect: 0, fit: { w: 0, h: 0 }, zoom: 1, maxHeight: MAX })

    expect(style.maxWidth).toBe('100%')
    expect(style.maxHeight).toBe(MAX)
    expect(style.width).toBeUndefined()
  })

  // O zoom amplia o que está na tela, não a resolução do arquivo
  it('com zoom, o tamanho é explícito e parte do exibido', () => {
    const style = canvasDisplayStyle({
      aspect: 16 / 9,
      fit: { w: 800, h: 450 },
      zoom: 2,
      maxHeight: MAX,
    })

    expect(style.width).toBe(1600)
    expect(style.height).toBe(900)
  })

  it('com zoom mas sem medida do exibido, não inventa tamanho', () => {
    const style = canvasDisplayStyle({ aspect: 16 / 9, fit: { w: 0, h: 0 }, zoom: 2, maxHeight: MAX })

    expect(style.width).toBe(`min(100%, calc(52vh * ${16 / 9}))`)
  })

  it('o cursor de edição vale em todos os casos', () => {
    for (const style of [
      canvasDisplayStyle({ aspect: 1.5, fit: { w: 0, h: 0 }, zoom: 1, maxHeight: MAX }),
      canvasDisplayStyle({ aspect: 0, fit: { w: 0, h: 0 }, zoom: 1, maxHeight: MAX }),
      canvasDisplayStyle({ aspect: 1.5, fit: { w: 10, h: 10 }, zoom: 3, maxHeight: MAX }),
    ]) {
      expect(style.cursor).toBe('crosshair')
    }
  })
})
