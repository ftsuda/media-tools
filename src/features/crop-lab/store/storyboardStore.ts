import { create } from 'zustand'
import type { StoryboardItem } from '../../../types'

interface StoryboardState {
  items: StoryboardItem[]
  checkedIds: string[]
  addItem: (item: Omit<StoryboardItem, 'id' | 'createdAt'>) => void
  removeItem: (id: string) => void
  toggleChecked: (id: string) => void
  clear: () => void
}

function generateId(): string {
  return typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2, 10)
}

/**
 * Galeria de recortes do CropLab usada para compor um storyboard: cada
 * recorte "adicionado" fica retido aqui — independente da imagem carregada
 * no momento — até o usuário baixar o arquivo combinado ou removê-lo.
 */
export const useStoryboardStore = create<StoryboardState>()((set) => ({
  items: [],
  checkedIds: [],

  addItem: (item) =>
    set((state) => ({
      items: [...state.items, { id: generateId(), createdAt: Date.now(), ...item }],
    })),

  removeItem: (id) =>
    set((state) => ({
      items: state.items.filter((i) => i.id !== id),
      checkedIds: state.checkedIds.filter((c) => c !== id),
    })),

  toggleChecked: (id) =>
    set((state) => ({
      checkedIds: state.checkedIds.includes(id)
        ? state.checkedIds.filter((c) => c !== id)
        : [...state.checkedIds, id],
    })),

  clear: () => set({ items: [], checkedIds: [] }),
}))
