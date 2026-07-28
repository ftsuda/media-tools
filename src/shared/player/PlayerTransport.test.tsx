import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PlayerTransport } from './PlayerTransport'
import { useExportStore } from '../stores/exportStore'
import { makeController, withPlayer } from './testHarness'

// T136 — todo o transporte ligado ao contexto, e inerte durante a exportação
// (D08: uma seta ou um clique acidental congelava o arquivo em produção).

beforeEach(() => {
  useExportStore.getState().reset()
})

describe('PlayerTransport', () => {
  it('play/pause chama o controlador', async () => {
    const controller = makeController()
    render(withPlayer(controller, <PlayerTransport />))
    await userEvent.click(screen.getByRole('button', { name: 'Play' }))
    expect(controller.togglePlay).toHaveBeenCalled()
  })

  it('mostra Pause quando está reproduzindo', () => {
    render(withPlayer(makeController({ isPlaying: true }), <PlayerTransport />))
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument()
  })

  it('reverso, passo de quadro e mudo chamam o controlador', async () => {
    const controller = makeController()
    render(withPlayer(controller, <PlayerTransport />))
    await userEvent.click(screen.getByRole('button', { name: 'Reverso' }))
    await userEvent.click(screen.getByRole('button', { name: 'Frame anterior' }))
    await userEvent.click(screen.getByRole('button', { name: 'Próximo frame' }))
    await userEvent.click(screen.getByRole('button', { name: 'Mutar som' }))
    expect(controller.toggleReverse).toHaveBeenCalled()
    expect(controller.stepBackward).toHaveBeenCalled()
    expect(controller.stepForward).toHaveBeenCalled()
    expect(controller.toggleMute).toHaveBeenCalled()
  })

  it('o seletor de fps escreve no controlador', async () => {
    const controller = makeController()
    render(withPlayer(controller, <PlayerTransport />))
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'FPS' }), '60')
    expect(controller.setFps).toHaveBeenCalledWith(60)
  })

  it('exibe o instante corrente e o atualiza sozinho', () => {
    const controller = makeController()
    render(withPlayer(controller, <PlayerTransport />))
    expect(screen.getByText('00:00.000')).toBeInTheDocument()
    act(() => controller.time.set(65.5))
    expect(screen.getByText('01:05.500')).toBeInTheDocument()
  })

  it('sinaliza a detecção de fps em andamento', () => {
    render(withPlayer(makeController({ isDetecting: true }), <PlayerTransport />))
    expect(screen.getByTitle('Detectando FPS')).toBeInTheDocument()
  })

  it('tudo desabilitado durante a exportação (D08)', () => {
    render(withPlayer(makeController(), <PlayerTransport />))
    act(() => useExportStore.getState().start())

    for (const name of ['Play', 'Reverso', 'Frame anterior', 'Próximo frame', 'Mutar som']) {
      expect(screen.getByRole('button', { name })).toBeDisabled()
    }
    expect(screen.getByRole('combobox', { name: 'FPS' })).toBeDisabled()
  })

  it('volta a habilitar quando a exportação termina', () => {
    render(withPlayer(makeController(), <PlayerTransport />))
    act(() => useExportStore.getState().start())
    act(() => useExportStore.getState().finish())
    expect(screen.getByRole('button', { name: 'Play' })).toBeEnabled()
  })
})
