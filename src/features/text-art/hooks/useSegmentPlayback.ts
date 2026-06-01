import type { Segment } from '../../../types'

export function getNextSegmentTime(currentTime: number, segments: Segment[]): number | null {
  if (segments.length === 0) return null

  // Find if we're inside a valid segment
  const active = segments.find((s) => currentTime >= s.start && currentTime <= s.end)
  if (active) return null

  // Before first segment: seek to first
  if (currentTime < segments[0].start) return segments[0].start

  // Between segments or past end: find next segment start
  for (const seg of segments) {
    if (seg.start > currentTime) return seg.start
  }

  // Past all segments
  return null
}

export function useSegmentPlayback() {
  return { getNextSegmentTime }
}
