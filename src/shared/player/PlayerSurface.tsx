import type { CSSProperties, ReactNode } from 'react'
import { useVideoPlayerContext } from './VideoPlayerProvider'

/**
 * T135 — A superfície visível.
 *
 * `surface="video"`: o próprio elemento aparece, com altura máxima
 * configurável (o Frame Extractor limita a 35vh para sobrar espaço aos trechos,
 * à exportação e à grade de quadros).
 *
 * `surface="canvas"`: a ferramenta desenha o próprio canvas e o `<video>` fica
 * oculto atrás dele, servindo só como fonte de imagem — é o que o TextArt já
 * fazia com a prop `hideVideo`, agora como configuração e não como caso
 * especial.
 */

interface PlayerSurfaceProps {
  surface?: 'video' | 'canvas'
  /** Altura máxima do elemento no modo `video`. */
  maxHeight?: string
  /** Superfície da ferramenta, exibida no modo `canvas`. */
  children?: ReactNode
}

export function PlayerSurface({ surface = 'video', maxHeight, children }: PlayerSurfaceProps) {
  const { videoRef, url } = useVideoPlayerContext()
  const hidden = surface === 'canvas'

  const style: CSSProperties = hidden
    ? { display: 'none' }
    : maxHeight
      ? { maxHeight }
      : {}

  return (
    <>
      {/*
        A superfície ocupa a altura do próprio conteúdo, e não toda a sobra da
        coluna. Enquanto ela crescia, os controles eram empurrados para o rodapé
        da janela e sobrava um vazio entre eles e o canvas; agora vêm logo
        abaixo. O `overflow-auto` continua servindo ao zoom, em que o canvas
        fica maior que a coluna.
      */}
      {hidden && children && (
        <div
          className="d-flex justify-content-center overflow-auto flex-shrink-0"
          style={{ minHeight: 0 }}
        >
          {children}
        </div>
      )}
      {/* Sem URL não há vídeo nenhum: a mídia é uma imagem estática (T129a) */}
      {url && (
        <video ref={videoRef} src={url} className="w-100" style={style} aria-label="Vídeo" />
      )}
    </>
  )
}
