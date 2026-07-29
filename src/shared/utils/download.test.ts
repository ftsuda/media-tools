import { downloadBlob } from './download'

describe('downloadBlob', () => {
  beforeEach(() => {
    // URL.createObjectURL/revokeObjectURL são mocks persistentes de src/test/setup.ts;
    // vi.spyOn reaproveita essa mesma instância (não cria um wrapper novo), então o
    // histórico de chamadas precisa ser limpo aqui para não vazar entre os testes.
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('cria URL do blob, dispara clique no anchor e revoga a URL', () => {
    const fakeUrl = 'blob:http://localhost/abc123'
    const createURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue(fakeUrl)
    const revokeURL = vi.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined)
    const clickFn = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockReturnValue(undefined)

    const blob = new Blob(['data'], { type: 'image/jpeg' })
    downloadBlob(blob, 'image.jpg')

    expect(createURL).toHaveBeenCalledWith(blob)
    expect(clickFn).toHaveBeenCalledTimes(1)
    expect(revokeURL).toHaveBeenCalledWith(fakeUrl)
  })

  it('define o atributo download com o nome do arquivo', () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:fake')
    vi.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined)

    const captured: HTMLAnchorElement[] = []
    const origCreate = document.createElement.bind(document)
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const el = origCreate(tag)
      if (tag === 'a') captured.push(el as HTMLAnchorElement)
      return el
    })
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockReturnValue(undefined)

    downloadBlob(new Blob(), 'meu-arquivo.png')

    expect(captured[0]?.download).toBe('meu-arquivo.png')
  })

  it('revoga a URL sempre após o clique, nunca antes', () => {
    const fakeUrl = 'blob:http://localhost/xyz'
    vi.spyOn(URL, 'createObjectURL').mockReturnValue(fakeUrl)
    const revokeURL = vi.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined)

    let clickHappened = false
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
      clickHappened = true
      expect(revokeURL).not.toHaveBeenCalled()
    })

    downloadBlob(new Blob(), 'test.jpg')

    expect(clickHappened).toBe(true)
    expect(revokeURL).toHaveBeenCalledTimes(1)
  })
})
