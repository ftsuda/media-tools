import { useAssetStore } from './assetStore'

// Fase A — assetStore: registro de mídias derivadas (frames enviados, crops gerados)

function makeBlob() {
  return new Blob(['x'], { type: 'image/jpeg' })
}

beforeEach(() => {
  useAssetStore.setState({ assets: [] })
})

describe('assetStore', () => {
  it('addAsset adiciona asset com id e createdAt gerados', () => {
    const asset = useAssetStore.getState().addAsset({
      name: 'frame-00-01.jpg',
      blob: makeBlob(),
      mediaType: 'image',
      origin: 'frame',
    })

    expect(asset.id).toBeTruthy()
    expect(asset.createdAt).toBeGreaterThan(0)
    expect(useAssetStore.getState().assets).toHaveLength(1)
    expect(useAssetStore.getState().assets[0]).toBe(asset)
  })

  it('gera ids únicos para assets distintos', () => {
    const { addAsset } = useAssetStore.getState()
    const a = addAsset({ name: 'a.jpg', blob: makeBlob(), mediaType: 'image', origin: 'frame' })
    const b = addAsset({ name: 'b.jpg', blob: makeBlob(), mediaType: 'image', origin: 'crop' })

    expect(a.id).not.toBe(b.id)
    expect(useAssetStore.getState().assets).toHaveLength(2)
  })

  it('removeAsset remove apenas o asset indicado', () => {
    const { addAsset } = useAssetStore.getState()
    const a = addAsset({ name: 'a.jpg', blob: makeBlob(), mediaType: 'image', origin: 'frame' })
    const b = addAsset({ name: 'b.jpg', blob: makeBlob(), mediaType: 'image', origin: 'crop' })

    useAssetStore.getState().removeAsset(a.id)

    const assets = useAssetStore.getState().assets
    expect(assets).toHaveLength(1)
    expect(assets[0].id).toBe(b.id)
  })

  it('clearAssets esvazia a lista', () => {
    const { addAsset } = useAssetStore.getState()
    addAsset({ name: 'a.jpg', blob: makeBlob(), mediaType: 'image', origin: 'frame' })

    useAssetStore.getState().clearAssets()

    expect(useAssetStore.getState().assets).toHaveLength(0)
  })
})
