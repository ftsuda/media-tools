import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react'
import type { VideoController } from './useVideoController'

/**
 * T134 — O controlador publicado por contexto (DT-018).
 *
 * Antes o `videoRef` era repassado à mão para quatro consumidores — editor de
 * trechos, exportador, captura de quadro e extração automática — e cada um
 * anexava os próprios listeners ao mesmo elemento. Agora existe um dono só.
 */

const VideoPlayerContext = createContext<VideoController | null>(null)

interface VideoPlayerProviderProps {
  controller: VideoController
  children: ReactNode
}

export function VideoPlayerProvider({ controller, children }: VideoPlayerProviderProps) {
  return <VideoPlayerContext.Provider value={controller}>{children}</VideoPlayerContext.Provider>
}

export function useVideoPlayerContext(): VideoController {
  const controller = useContext(VideoPlayerContext)
  if (!controller) {
    throw new Error(
      'useVideoPlayerContext precisa estar dentro de um <VideoPlayerProvider>.',
    )
  }
  return controller
}

/** Igual ao anterior, mas devolve `null` fora do provider. */
export function useOptionalVideoPlayerContext(): VideoController | null {
  return useContext(VideoPlayerContext)
}

/**
 * Assina o instante corrente (DT-020). Só o componente que chama isto
 * re-renderiza a cada quadro — use `controller.time.get()` quando o valor for
 * lido dentro de um manipulador de evento, que não precisa re-renderizar nada.
 */
export function usePlayerTime(): number {
  const controller = useVideoPlayerContext()
  return useSyncExternalStore(controller.time.subscribe, controller.time.get, controller.time.get)
}
