import { useState, useEffect } from 'react'
import type { MediaType } from '../../types'

export interface MediaInfo {
  url: string
  type: MediaType
  name: string
  revoke: () => void
}

export function useMediaLoader(file: File | null): MediaInfo | null {
  const [info, setInfo] = useState<MediaInfo | null>(null)

  useEffect(() => {
    if (!file) {
      setInfo(null)
      return
    }
    const url = URL.createObjectURL(file)
    const type: MediaType = file.type.startsWith('video/') ? 'video' : 'image'
    setInfo({ url, type, name: file.name, revoke: () => URL.revokeObjectURL(url) })

    return () => {
      URL.revokeObjectURL(url)
    }
  }, [file])

  return info
}
