import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { z } from 'zod'

interface PreferencesState {
  theme: 'light' | 'dark'
  fps: number
  outputPreset: string
  setTheme: (theme: 'light' | 'dark') => void
  setFps: (fps: number) => void
  setOutputPreset: (preset: string) => void
}

export const PREFERENCES_STORAGE_KEY = 'mt-preferences'

export const PreferencesSchema = z.object({
  theme: z.enum(['light', 'dark']),
  fps: z.number().int().positive(),
  outputPreset: z.string().min(1),
})

const initialState = {
  theme: 'dark' as const,
  fps: 30,
  outputPreset: 'original',
}

export function createPreferencesStore() {
  return create<PreferencesState>()(
    persist(
      (set) => ({
        ...initialState,
        setTheme: (theme) => set({ theme }),
        setFps: (fps) => set({ fps }),
        setOutputPreset: (outputPreset) => set({ outputPreset }),
      }),
      {
        name: PREFERENCES_STORAGE_KEY,
        storage: createJSONStorage(() => localStorage),
        partialize: ({ theme, fps, outputPreset }) => ({ theme, fps, outputPreset }),
        merge: (persisted, current) => {
          const result = PreferencesSchema.safeParse(persisted)
          if (!result.success) return current
          return { ...current, ...result.data }
        },
      },
    ),
  )
}

export const usePreferencesStore = createPreferencesStore()
