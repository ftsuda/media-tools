import { useCropStore } from './cropStore'

const INITIAL = { selection: null, outputSize: null, squareMode: false, outScale: 1 }

describe('cropStore — estado inicial', () => {
  beforeEach(() => useCropStore.setState(INITIAL))

  it('selection inicial é null', () => expect(useCropStore.getState().selection).toBeNull())
  it('outputSize inicial é null', () => expect(useCropStore.getState().outputSize).toBeNull())
  it('squareMode inicial é false', () => expect(useCropStore.getState().squareMode).toBe(false))
  it('outScale inicial é 1', () => expect(useCropStore.getState().outScale).toBe(1))
})

describe('cropStore — ações', () => {
  beforeEach(() => useCropStore.setState(INITIAL))

  it('setSelection atualiza a seleção', () => {
    useCropStore.getState().setSelection({ x: 10, y: 20, width: 200, height: 150 })
    expect(useCropStore.getState().selection).toEqual({ x: 10, y: 20, width: 200, height: 150 })
  })

  it('setSelection com null limpa a seleção', () => {
    useCropStore.getState().setSelection({ x: 0, y: 0, width: 100, height: 100 })
    useCropStore.getState().setSelection(null)
    expect(useCropStore.getState().selection).toBeNull()
  })

  it('setOutputSize atualiza as dimensões de saída', () => {
    useCropStore.getState().setOutputSize({ width: 640, height: 480 })
    expect(useCropStore.getState().outputSize).toEqual({ width: 640, height: 480 })
  })

  it('setSquareMode ativa e desativa o modo quadrado', () => {
    useCropStore.getState().setSquareMode(true)
    expect(useCropStore.getState().squareMode).toBe(true)
    useCropStore.getState().setSquareMode(false)
    expect(useCropStore.getState().squareMode).toBe(false)
  })

  it('setOutScale atualiza a escala de saída', () => {
    useCropStore.getState().setOutScale(0.5)
    expect(useCropStore.getState().outScale).toBe(0.5)
  })

  it('clear redefine todos os campos para o estado inicial', () => {
    useCropStore.getState().setSelection({ x: 5, y: 5, width: 100, height: 100 })
    useCropStore.getState().setOutputSize({ width: 200, height: 150 })
    useCropStore.getState().setSquareMode(true)
    useCropStore.getState().setOutScale(0.75)
    useCropStore.getState().clear()
    const s = useCropStore.getState()
    expect(s.selection).toBeNull()
    expect(s.outputSize).toBeNull()
    expect(s.squareMode).toBe(false)
    expect(s.outScale).toBe(1)
  })
})
