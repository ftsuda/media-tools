/**
 * DT-020 — O instante corrente não é estado de React.
 *
 * `requestVideoFrameCallback` entrega um valor novo a cada quadro apresentado:
 * 30 a 60 vezes por segundo. Guardar isso em `useState` re-renderizaria a
 * página inteira nessa cadência — pior do que os quatro re-renders por segundo
 * do `timeupdate` que a FASE 13 veio eliminar (D05).
 *
 * O valor vive aqui, fora do React. Quem só precisa lê-lo em um manipulador de
 * evento chama `get()` e não re-renderiza nunca; quem precisa exibi-lo assina
 * com `useSyncExternalStore` e re-renderiza sozinho, sem arrastar a árvore
 * junto (`usePlayerTime`).
 */
export interface TimeSource {
  get: () => number
  set: (value: number) => void
  subscribe: (listener: () => void) => () => void
}

export function createTimeSource(initial = 0): TimeSource {
  let value = initial
  const listeners = new Set<() => void>()

  return {
    get: () => value,
    set(next) {
      // `useSyncExternalStore` compara por identidade: notificar com o mesmo
      // número já seria descartado, mas nem chegar a chamar é mais barato
      if (next === value || !Number.isFinite(next)) return
      value = next
      for (const listener of listeners) listener()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}
