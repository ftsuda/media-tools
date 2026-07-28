import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SegmentEditor } from './SegmentEditor'
import { makeSegmentsStore } from '../player/testHarness'
import { EMPTY_DRAFT } from '../player/segmentsSlice'
import type { SegmentPlayback } from '../player/useSegmentPlayback'
import type { Segment } from '../../types'

// T139 — o editor virou a vista do rascunho que mora no store. O estado saiu
// daqui para que os atalhos M, I e O possam escrever nele a partir do registro
// central de teclado (T138).

let store: ReturnType<typeof makeSegmentsStore>
let now = 0

function renderEditor(duration?: number, playback?: SegmentPlayback) {
  return render(
    <SegmentEditor
      segmentsStore={store}
      getCurrentTime={() => now}
      duration={duration}
      playback={playback}
    />,
  )
}

/** Dublê do controlador de reprodução de trechos. */
function makePlayback(playing: Segment | null = null): SegmentPlayback {
  return { playing, toggle: vi.fn() }
}

beforeEach(() => {
  store = makeSegmentsStore()
  now = 0
})

describe('SegmentEditor', () => {
  it('marca o início na posição atual', async () => {
    renderEditor()
    now = 12.5
    await userEvent.click(screen.getByRole('button', { name: /marcar início/i }))
    expect(store.getState().segmentDraft).toEqual({ start: 12.5, end: 12.5, pending: true })
    expect(screen.getByRole('textbox', { name: /tempo de início/i })).toHaveValue('00:12.500')
  })

  it('marca o fim na posição atual', async () => {
    renderEditor()
    now = 3
    await userEvent.click(screen.getByRole('button', { name: /marcar fim/i }))
    expect(store.getState().segmentDraft.end).toBe(3)
  })

  it('adiciona o trecho digitado', async () => {
    renderEditor()
    const start = screen.getByRole('textbox', { name: /tempo de início/i })
    fireEvent.change(start, { target: { value: '00:01.000' } })
    fireEvent.blur(start)

    const end = screen.getByRole('textbox', { name: /tempo de fim/i })
    fireEvent.change(end, { target: { value: '00:04.000' } })
    fireEvent.blur(end)

    await userEvent.click(screen.getByRole('button', { name: /adicionar segmento/i }))
    expect(store.getState().segments).toEqual([{ start: 1, end: 4 }])
  })

  it('recusa fim antes do início e explica por quê', async () => {
    renderEditor()
    await userEvent.click(screen.getByRole('button', { name: /adicionar segmento/i }))
    expect(screen.getByText(/o tempo de fim deve ser maior/i)).toBeInTheDocument()
    expect(store.getState().segments).toEqual([])
  })

  it('repassa a duração ao adicionar, para o trecho ser limitado', async () => {
    renderEditor(10)
    act(() => store.getState().setSegmentDraft({ start: 1, end: 99 }))
    await userEvent.click(screen.getByRole('button', { name: /adicionar segmento/i }))
    expect(store.getState().segments).toEqual([{ start: 1, end: 10 }])
  })

  it('texto inválido volta ao valor anterior', () => {
    renderEditor()
    const start = screen.getByRole('textbox', { name: /tempo de início/i })
    fireEvent.change(start, { target: { value: 'abacaxi' } })
    fireEvent.blur(start)
    expect(start).toHaveValue('00:00.000')
    expect(store.getState().segmentDraft.start).toBe(0)
  })

  it('lista os trechos e remove pelo botão', async () => {
    store.getState().addSegment({ start: 1, end: 2 })
    store.getState().addSegment({ start: 5, end: 6 })
    renderEditor()
    expect(screen.getByText('00:01.000 → 00:02.000')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /remover segmento 1/i }))
    expect(store.getState().segments).toEqual([{ start: 5, end: 6 }])
  })

  it('mostra a lista já normalizada — sobreposição aparece fundida', () => {
    store.getState().addSegment({ start: 0, end: 3 })
    store.getState().addSegment({ start: 2, end: 5 })
    renderEditor()
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
    expect(screen.getByText('00:00.000 → 00:05.000')).toBeInTheDocument()
  })

  it('avisa que o início está marcado e espera o fim', () => {
    store.setState({ segmentDraft: { start: 2, end: 2, pending: true } })
    renderEditor()
    expect(screen.getByRole('status')).toHaveTextContent(/início marcado em 00:02.000/i)
  })

  it('os campos seguem o rascunho quando ele muda por fora (atalho M)', () => {
    renderEditor()
    act(() => store.setState({ segmentDraft: { start: 7, end: 9, pending: true } }))
    expect(screen.getByRole('textbox', { name: /tempo de início/i })).toHaveValue('00:07.000')
    expect(screen.getByRole('textbox', { name: /tempo de fim/i })).toHaveValue('00:09.000')
  })

  it('mostra a duração de cada trecho ao lado dos tempos', () => {
    store.getState().addSegment({ start: 1.25, end: 4 })
    renderEditor()
    expect(screen.getByText('00:01.250 → 00:04.000')).toBeInTheDocument()
    expect(screen.getByText('(Duração: 00:02.750)')).toBeInTheDocument()
  })

  it('o botão de reproduzir entrega o trecho da linha clicada', async () => {
    store.getState().addSegment({ start: 1, end: 2 })
    store.getState().addSegment({ start: 5, end: 6 })
    const playback = makePlayback()
    renderEditor(undefined, playback)

    await userEvent.click(screen.getByRole('button', { name: /reproduzir segmento 2/i }))
    expect(playback.toggle).toHaveBeenCalledWith({ start: 5, end: 6 })
  })

  it('o trecho em reprodução oferece parar, e só ele', () => {
    store.getState().addSegment({ start: 1, end: 2 })
    store.getState().addSegment({ start: 5, end: 6 })
    renderEditor(undefined, makePlayback({ start: 5, end: 6 }))

    expect(screen.getByRole('button', { name: /parar segmento 2/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /reproduzir segmento 1/i })).toBeInTheDocument()
  })

  // Imagem estática do TextArt: há linha de tempo e trechos, mas não há vídeo
  it('sem reprodução disponível, a lista traz só o botão de remover', () => {
    store.getState().addSegment({ start: 1, end: 2 })
    renderEditor()

    expect(screen.queryByRole('button', { name: /reproduzir segmento/i })).toBeNull()
    expect(screen.getByRole('button', { name: /remover segmento 1/i })).toBeInTheDocument()
  })

  it('não registra listener de teclado próprio — isso é do registro central', () => {
    const spy = vi.spyOn(window, 'addEventListener')
    renderEditor()
    const keyListeners = spy.mock.calls.filter(([event]) => event === 'keydown')
    expect(keyListeners).toHaveLength(0)
    spy.mockRestore()
    expect(store.getState().segmentDraft).toEqual(EMPTY_DRAFT)
  })
})
