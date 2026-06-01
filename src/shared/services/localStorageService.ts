import { z } from 'zod'

export const localStorageService = {
  set<T>(key: string, value: T): void {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // quota exceeded or serialization error — silent fail
    }
  },

  get<T>(key: string, schema: z.ZodType<T>): T | null {
    const raw = localStorage.getItem(key)
    if (raw === null) return null
    let parsed: unknown
    try {
      parsed = JSON.parse(raw)
    } catch {
      return null
    }
    // parse throws ZodError if invalid — callers can catch or let it propagate
    return schema.parse(parsed)
  },

  remove(key: string): void {
    localStorage.removeItem(key)
  },
}
