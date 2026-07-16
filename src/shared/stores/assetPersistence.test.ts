import 'fake-indexeddb/auto'
import { renderHook, act } from '@testing-library/react'
import { persistAssets, loadPersistedAssets, useAssetPersistence } from './assetPersistence'
import { useAssetStore, type Asset } from './assetStore'

// Persistência do AssetBin — assets sobrevivem ao reload via IndexedDB

function makeAsset(name: string): Asset {
  return {
    id: name,
    name,
    blob: new Blob(['x'], { type: 'image/jpeg' }),
    mediaType: 'image',
    origin: 'frame',
    createdAt: 1,
  }
}

beforeEach(async () => {
  useAssetStore.setState({ assets: [] })
  await persistAssets([])
})

describe('persistAssets / loadPersistedAssets', () => {
  it('roundtrip: salva e recupera assets com blob', async () => {
    await persistAssets([makeAsset('a.jpg'), makeAsset('b.jpg')])

    const loaded = await loadPersistedAssets()
    expect(loaded).toHaveLength(2)
    expect(loaded[0].name).toBe('a.jpg')
    expect(loaded[0].blob).toBeInstanceOf(Blob)
    expect(loaded[0].blob.type).toBe('image/jpeg')
  })

  it('retorna lista vazia quando nada foi salvo', async () => {
    expect(await loadPersistedAssets()).toEqual([])
  })
})

describe('useAssetPersistence', () => {
  it('restaura assets persistidos quando a sessão está vazia', async () => {
    await persistAssets([makeAsset('salvo.jpg')])

    renderHook(() => useAssetPersistence())
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20))
    })

    expect(useAssetStore.getState().assets.map((a) => a.name)).toEqual(['salvo.jpg'])
  })

  it('não sobrescreve assets da sessão atual', async () => {
    await persistAssets([makeAsset('antigo.jpg')])
    useAssetStore.setState({ assets: [makeAsset('atual.jpg')] })

    renderHook(() => useAssetPersistence())
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20))
    })

    expect(useAssetStore.getState().assets.map((a) => a.name)).toEqual(['atual.jpg'])
  })

  it('salva mudanças no store com debounce', async () => {
    vi.useFakeTimers()
    renderHook(() => useAssetPersistence())

    act(() => {
      useAssetStore.getState().addAsset({
        name: 'novo.jpg',
        blob: new Blob(['y'], { type: 'image/jpeg' }),
        mediaType: 'image',
        origin: 'crop',
      })
    })

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000)
    })
    vi.useRealTimers()

    const loaded = await loadPersistedAssets()
    expect(loaded.map((a) => a.name)).toEqual(['novo.jpg'])
  })
})
