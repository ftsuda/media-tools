import { useEffect, useRef } from 'react'
import { useTextArtStore } from '../store/textArtStore'
import { indexedDBService } from '../../../shared/services/indexedDBService'
import type { Overlay, Segment } from '../../../types'

const DB_NAME = 'media-tools'
const DB_VERSION = 1
const OVERLAY_STORE = 'overlays'
const SEGMENT_STORE = 'segments'
const DEBOUNCE_MS = 1000

let dbReady = false

async function ensureDb() {
  if (dbReady) return
  await indexedDBService.open(DB_NAME, DB_VERSION, [OVERLAY_STORE, SEGMENT_STORE])
  dbReady = true
}

export function resetAutoSaveDb() {
  dbReady = false
}

export function useAutoSave() {
  const overlayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const segmentTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const prevOverlaysRef = useRef<Overlay[]>(useTextArtStore.getState().overlays)
  const prevSegmentsRef = useRef<Segment[]>(useTextArtStore.getState().segments)

  useEffect(() => {
    ensureDb()
  }, [])

  useEffect(() => {
    const unsub = useTextArtStore.subscribe((state) => {
      if (state.overlays !== prevOverlaysRef.current) {
        prevOverlaysRef.current = state.overlays
        if (overlayTimerRef.current) clearTimeout(overlayTimerRef.current)
        overlayTimerRef.current = setTimeout(async () => {
          await ensureDb()
          await indexedDBService.put(OVERLAY_STORE, 'current', state.overlays)
        }, DEBOUNCE_MS)
      }

      if (state.segments !== prevSegmentsRef.current) {
        prevSegmentsRef.current = state.segments
        if (segmentTimerRef.current) clearTimeout(segmentTimerRef.current)
        segmentTimerRef.current = setTimeout(async () => {
          await ensureDb()
          await indexedDBService.put(SEGMENT_STORE, 'current', state.segments)
        }, DEBOUNCE_MS)
      }
    })

    return () => {
      unsub()
      if (overlayTimerRef.current) clearTimeout(overlayTimerRef.current)
      if (segmentTimerRef.current) clearTimeout(segmentTimerRef.current)
    }
  }, [])
}
