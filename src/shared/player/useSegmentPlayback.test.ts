import { describe, it, expect, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useSegmentPlayback } from './useSegmentPlayback'
import { makeController } from './testHarness'
import type { VideoController } from './useVideoController'

// Reprodução de um trecho marcado: busca o início, toca e para no fim.

const seg = { start: 2, end: 5 }
const outro = { start: 7, end: 9 }

function renderPlayback(controller: VideoController) {
  return renderHook(({ c }) => useSegmentPlayback(c), { initialProps: { c: controller } })
}

describe('useSegmentPlayback', () => {
  it('toca o trecho: busca o início e manda tocar', () => {
    const controller = makeController()
    const { result } = renderPlayback(controller)

    act(() => result.current.toggle(seg))

    expect(controller.seek).toHaveBeenCalledWith(2)
    expect(controller.play).toHaveBeenCalled()
    expect(result.current.playing).toEqual(seg)
  })

  it('para quando o relógio chega ao fim, e não antes', () => {
    const controller = makeController()
    const { result } = renderPlayback(controller)
    act(() => result.current.toggle(seg))

    act(() => controller.time.set(4.9))
    expect(controller.pause).not.toHaveBeenCalled()
    expect(result.current.playing).toEqual(seg)

    act(() => controller.time.set(5))
    expect(controller.pause).toHaveBeenCalled()
    expect(result.current.playing).toBeNull()
  })

  it('clicar no trecho que já toca interrompe', () => {
    const controller = makeController()
    const { result } = renderPlayback(controller)

    act(() => result.current.toggle(seg))
    act(() => result.current.toggle(seg))

    expect(controller.pause).toHaveBeenCalled()
    expect(result.current.playing).toBeNull()
  })

  it('clicar em outro trecho troca a reprodução', () => {
    const controller = makeController()
    const { result } = renderPlayback(controller)

    act(() => result.current.toggle(seg))
    act(() => result.current.toggle(outro))

    expect(controller.seek).toHaveBeenLastCalledWith(7)
    expect(result.current.playing).toEqual(outro)
  })

  // O fim do trecho anterior não pode continuar valendo depois da troca
  it('depois de trocar, para no fim do trecho novo', () => {
    const controller = makeController()
    const { result } = renderPlayback(controller)

    act(() => result.current.toggle(seg))
    act(() => result.current.toggle(outro))

    act(() => controller.time.set(5))
    expect(result.current.playing).toEqual(outro)

    act(() => controller.time.set(9))
    expect(result.current.playing).toBeNull()
  })

  it('pausar por fora encerra a reprodução do trecho', () => {
    const controller = makeController()
    const { result, rerender } = renderPlayback(controller)
    act(() => result.current.toggle(seg))

    // O evento `play` chega depois do clique — só então o trecho está tocando
    rerender({ c: { ...controller, isPlaying: true } })
    expect(result.current.playing).toEqual(seg)

    rerender({ c: { ...controller, isPlaying: false } })
    expect(result.current.playing).toBeNull()
  })

  // `isPlaying` ainda é `false` no instante do clique: se isso já contasse como
  // "pausado por fora", a reprodução morreria antes de começar
  it('o intervalo até o evento `play` não cancela a reprodução', () => {
    const controller = makeController()
    const { result, rerender } = renderPlayback(controller)

    act(() => result.current.toggle(seg))
    rerender({ c: { ...controller } })

    expect(result.current.playing).toEqual(seg)
  })

  // T145 — parado, o relógio bate de 30 a 60 vezes por segundo sem ninguém
  // escutando; a assinatura só existe enquanto há trecho tocando
  it('parado, não assina o relógio', () => {
    const controller = makeController()
    const subscribe = vi.spyOn(controller.time, 'subscribe')

    const { result } = renderPlayback(controller)
    expect(subscribe).not.toHaveBeenCalled()

    act(() => result.current.toggle(seg))
    expect(subscribe).toHaveBeenCalled()
  })
})
