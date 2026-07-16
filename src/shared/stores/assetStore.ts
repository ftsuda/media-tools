import { create } from 'zustand'
import type { MediaType } from '../../types'

export type AssetOrigin = 'upload' | 'frame' | 'crop'

export interface Asset {
  id: string
  name: string
  blob: Blob
  mediaType: MediaType
  origin: AssetOrigin
  createdAt: number
}

export type AssetInit = Omit<Asset, 'id' | 'createdAt'>

interface AssetState {
  assets: Asset[]
  addAsset: (init: AssetInit) => Asset
  removeAsset: (id: string) => void
  clearAssets: () => void
}

function generateId(): string {
  return typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2, 10)
}

export const useAssetStore = create<AssetState>()((set) => ({
  assets: [],

  addAsset: (init) => {
    const asset: Asset = { id: generateId(), createdAt: Date.now(), ...init }
    set((state) => ({ assets: [...state.assets, asset] }))
    return asset
  },

  removeAsset: (id) =>
    set((state) => ({ assets: state.assets.filter((a) => a.id !== id) })),

  clearAssets: () => set({ assets: [] }),
}))
