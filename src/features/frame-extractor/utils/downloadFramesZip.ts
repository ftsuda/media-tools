import { zip } from 'fflate'
import { dataUrlToBytes } from '../../../shared/utils/dataUrlToBlob'
import { downloadBlob } from '../../../shared/utils/download'
import { formatTime } from '../../../shared/utils/formatTime'
import type { Frame } from '../../../types'

/**
 * Empacota os frames em um ZIP (sem recompressão — JPEG/PNG já são
 * comprimidos) e dispara o download como frames.zip.
 */
export async function downloadFramesZip(frames: Frame[], zipName = 'frames.zip'): Promise<void> {
  if (frames.length === 0) return

  const files: Record<string, Uint8Array> = {}
  for (const frame of frames) {
    const { bytes, mime } = dataUrlToBytes(frame.dataUrl)
    const timestamp = formatTime(frame.time).replace(/[:.]/g, '-')
    const ext = mime === 'image/png' ? 'png' : 'jpg'

    let name = `frame-${timestamp}.${ext}`
    for (let i = 2; files[name]; i++) {
      name = `frame-${timestamp}-${i}.${ext}`
    }
    files[name] = bytes
  }

  const zipped = await new Promise<Uint8Array>((resolve, reject) => {
    zip(files, { level: 0 }, (err, data) => (err ? reject(err) : resolve(data)))
  })

  downloadBlob(new Blob([zipped as BlobPart], { type: 'application/zip' }), zipName)
}
