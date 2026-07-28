import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import { VideoWorkbench } from './VideoWorkbench'
import { useExportStore } from '../stores/exportStore'
import { makeController, withPlayer, makeSegmentsStore } from './testHarness'
import type { SegmentsStoreHook } from './segmentsSlice'

// T140 — a mesma composição nas duas ferramentas, configurada por prop.

let store: ReturnType<typeof makeSegmentsStore>

beforeEach(() => {
  store = makeSegmentsStore()
  useExportStore.getState().reset()
})

describe('VideoWorkbench — configuração do Frame Extractor', () => {
  beforeEach(() => {
    render(
      withPlayer(
        makeController({ duration: 20 }),
        <VideoWorkbench segmentsStore={store} videoMaxHeight="45vh" />,
      ),
    )
  })

  it('monta superfície, transporte, barra e editor', () => {
    expect(screen.getByLabelText('Vídeo')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument()
    expect(screen.getByRole('slider', { name: 'Posição do vídeo' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /adicionar segmento/i })).toBeInTheDocument()
  })

  it('tem uma barra de busca só (DT-019)', () => {
    expect(screen.getAllByRole('slider')).toHaveLength(1)
  })

  it('os trechos do store aparecem desenhados na barra', () => {
    act(() => store.getState().addSegment({ start: 2, end: 4 }))
    expect(screen.getByRole('mark', { name: 'Segmento 1' })).toBeInTheDocument()
  })
})

describe('VideoWorkbench — configuração do TextArt', () => {
  it('modo canvas: a superfície da ferramenta aparece e o vídeo fica oculto', () => {
    render(
      withPlayer(
        makeController(),
        <VideoWorkbench segmentsStore={store} surface="canvas">
          <canvas aria-label="Canvas de edição" />
        </VideoWorkbench>,
      ),
    )
    expect(screen.getByLabelText('Canvas de edição')).toBeInTheDocument()
    expect(screen.getByLabelText('Vídeo')).toHaveStyle({ display: 'none' })
  })

  it('sem vídeo não há transporte a oferecer, mas a linha de tempo continua (T129a)', () => {
    render(
      withPlayer(
        makeController({ url: null, hasVideo: false, duration: 8 }),
        <VideoWorkbench segmentsStore={store} surface="canvas">
          <canvas aria-label="Canvas de edição" />
        </VideoWorkbench>,
      ),
    )
    expect(screen.queryByRole('button', { name: 'Play' })).not.toBeInTheDocument()
    expect(screen.getByRole('slider', { name: 'Posição do vídeo' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /adicionar segmento/i })).toBeInTheDocument()
  })

  it('exibe o rodapé recebido', () => {
    render(
      withPlayer(
        makeController(),
        <VideoWorkbench segmentsStore={store} footer={<button type="button">Exportar</button>} />,
      ),
    )
    expect(screen.getByRole('button', { name: 'Exportar' })).toBeInTheDocument()
  })
})

// Reprodução de um trecho a partir da própria lista
describe('VideoWorkbench — reproduzir o trecho marcado', () => {
  it('o botão da linha busca o início e toca', () => {
    const controller = makeController({ duration: 20 })
    store.getState().addSegment({ start: 3, end: 8 })
    render(withPlayer(controller, <VideoWorkbench segmentsStore={store} />))

    act(() => {
      screen.getByRole('button', { name: /reproduzir segmento 1/i }).click()
    })

    expect(controller.seek).toHaveBeenCalledWith(3)
    expect(controller.play).toHaveBeenCalled()
    expect(screen.getByRole('button', { name: /parar segmento 1/i })).toBeInTheDocument()
  })

  it('sem vídeo não há o que reproduzir (T129a)', () => {
    store.getState().addSegment({ start: 3, end: 8 })
    render(
      withPlayer(
        makeController({ url: null, hasVideo: false, duration: 20 }),
        <VideoWorkbench segmentsStore={store} surface="canvas" />,
      ),
    )

    expect(screen.queryByRole('button', { name: /reproduzir segmento/i })).toBeNull()
    expect(screen.getByRole('button', { name: /remover segmento 1/i })).toBeInTheDocument()
  })
})

describe('VideoWorkbench — atalhos', () => {
  let controller: ReturnType<typeof makeController>

  beforeEach(() => {
    controller = makeController({ duration: 20 })
    controller.time.set(4)
    render(withPlayer(controller, <VideoWorkbench segmentsStore={store} />))
  })

  function press(key: string) {
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    })
  }

  it('M marca o início e o segundo M fecha o trecho', () => {
    press('m')
    expect(store.getState().segmentDraft).toEqual({ start: 4, end: 4, pending: true })

    act(() => controller.time.set(9))
    press('m')
    expect(store.getState().segments).toEqual([{ start: 4, end: 9 }])
  })

  it('o trecho fechado pelo M respeita a duração do controlador', () => {
    press('m')
    act(() => controller.time.set(999))
    press('m')
    expect(store.getState().segments).toEqual([{ start: 4, end: 20 }])
  })

  it('I e O escrevem no rascunho do store', () => {
    press('i')
    act(() => controller.time.set(11))
    press('o')
    expect(store.getState().segmentDraft.start).toBe(4)
    expect(store.getState().segmentDraft.end).toBe(11)
  })

  it('durante a exportação o teclado não faz nada (D08)', () => {
    act(() => useExportStore.getState().start())
    press('m')
    expect(store.getState().segmentDraft.pending).toBe(false)
  })
})

// T145 — a medição prometida pelo DT-020. O relógio bate de 30 a 60 vezes por
// segundo; se cada batida re-renderizasse o workbench, a troca de `timeupdate`
// por `requestVideoFrameCallback` teria piorado o que veio corrigir.
describe('VideoWorkbench — custo de re-render durante a reprodução (T145)', () => {
  /**
   * O workbench chama `segmentsStore(...)` uma vez por seletor a cada render.
   * Contar as chamadas mede os renders dele sem depender de quantos seletores
   * ele usa — e sem que o componente precise saber que está sendo medido.
   */
  function countingStore(target: ReturnType<typeof makeSegmentsStore>) {
    const counter = { selectorCalls: 0 }
    const hook = ((selector) => {
      counter.selectorCalls++
      return target(selector)
    }) as SegmentsStoreHook
    return { hook, counter }
  }

  it('60 quadros de relógio não re-renderizam o workbench', () => {
    const controller = makeController({ duration: 10, fps: 60 })
    const { hook, counter } = countingStore(store)
    render(withPlayer(controller, <VideoWorkbench segmentsStore={hook} />))

    const baseline = counter.selectorCalls
    expect(baseline).toBeGreaterThan(0)

    // Um `act` por quadro: em bloco só, o React agruparia tudo num render
    for (let frame = 1; frame <= 60; frame++) {
      act(() => controller.time.set(frame / 60))
    }

    expect(counter.selectorCalls).toBe(baseline)
  })

  it('mas a barra e o relógio acompanharam — o tempo está vivo', () => {
    const controller = makeController({ duration: 10, fps: 60 })
    const { hook } = countingStore(store)
    render(withPlayer(controller, <VideoWorkbench segmentsStore={hook} />))

    act(() => controller.time.set(3.5))

    expect(screen.getByRole('slider', { name: 'Posição do vídeo' })).toHaveValue('3.5')
    expect(screen.getByText('00:03.500')).toBeInTheDocument()
  })

  it('marcar um trecho re-renderiza — aí a lista mudou de verdade', () => {
    const controller = makeController({ duration: 10 })
    const { hook, counter } = countingStore(store)
    render(withPlayer(controller, <VideoWorkbench segmentsStore={hook} />))

    const baseline = counter.selectorCalls
    act(() => store.getState().addSegment({ start: 1, end: 2 }))
    expect(counter.selectorCalls).toBeGreaterThan(baseline)
  })
})
