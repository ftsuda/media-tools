import type { MediaType, Segment } from '../../types'
import { useMediaStore, type SourceTool } from '../stores/mediaStore'
import { useAssetStore, type AssetOrigin } from '../stores/assetStore'
import { useCropStore } from '../../features/crop-lab/store/cropStore'
import { useTextArtStore } from '../../features/text-art/store/textArtStore'
import { useFrameExtractorStore } from '../../features/frame-extractor/store/frameExtractorStore'
import { clearPersistedTextArt } from '../../features/text-art/utils/clearPersisted'
import {
  getMediaSignature,
  loadTextArtMediaSignature,
  persistTextArtSegments,
} from '../../features/text-art/utils/sessionMeta'

// Orquestração entre features (frame → crop, crop → textart). Depende dos stores
// das features de propósito: é o único ponto que conhece todas as ferramentas.
// Mantido fora do barrel de shared/utils para não vazar essa dependência.

export interface DeliverableMedia {
  blob: Blob
  name: string
  mediaType: MediaType
}

export interface OutgoingMedia extends DeliverableMedia {
  origin: AssetOrigin
}

/**
 * Entrega uma mídia a uma ferramenta sem registrá-la como asset:
 * limpa o estado da ferramenta de destino e grava a mídia no mediaStore
 * com o sourceTool do destino — a página de destino a carrega no mount.
 * Usada ao abrir um asset já existente (ex.: pelo AssetBin).
 * A navegação fica a cargo de quem chama (useNavigate).
 */
export async function deliverMediaToTool(media: DeliverableMedia, tool: SourceTool): Promise<void> {
  const file = new File([media.blob], media.name, { type: media.blob.type })

  if (tool === 'frames') {
    useFrameExtractorStore.getState().clearFrames()
  } else if (tool === 'crop') {
    useCropStore.getState().clear()
  } else if (tool === 'textart') {
    useTextArtStore.getState().clearAll()
    await clearPersistedTextArt()
  }

  const { setMedia, setSourceTool } = useMediaStore.getState()
  setMedia(file, '', media.mediaType)
  setSourceTool(tool)
}

/**
 * Envia o vídeo + os metadados de trechos (início/fim) do Frame Extractor
 * para o TextArt, que os usa como "Trechos para gravação".
 * Se a última sessão do TextArt usou O MESMO vídeo (assinatura persistida),
 * os overlays existentes são preservados; caso contrário a sessão é limpa.
 * Os segmentos enviados substituem os anteriores. Navegação por conta do caller.
 */
export async function sendSegmentsToTextArt(file: File, segments: Segment[]): Promise<void> {
  if (segments.length === 0) return

  const previousSignature = await loadTextArtMediaSignature().catch(() => null)
  const sameVideo = previousSignature === getMediaSignature(file)

  if (!sameVideo) {
    useTextArtStore.getState().clearAll()
    await clearPersistedTextArt()
  }

  // Substitui os segmentos no store e no autosave — sem persistir,
  // o restore() do mount devolveria os segmentos antigos
  useTextArtStore.setState({ segments: [...segments] })
  await persistTextArtSegments(segments)

  const { setMedia, setSourceTool } = useMediaStore.getState()
  setMedia(file, '', 'video')
  setSourceTool('textart')
}

/**
 * Envia uma mídia nova para outra ferramenta: registra como asset e entrega.
 */
export async function sendMediaToTool(media: OutgoingMedia, tool: SourceTool): Promise<void> {
  useAssetStore.getState().addAsset({
    name: media.name,
    blob: media.blob,
    mediaType: media.mediaType,
    origin: media.origin,
  })

  await deliverMediaToTool(media, tool)
}
