import { useStoryboardStore } from './storyboardStore'

const INITIAL = { items: [], checkedIds: [] }

function makeItem() {
  return { blob: new Blob(['x'], { type: 'image/jpeg' }), name: 'crop-1.jpg', width: 100, height: 80 }
}

describe('storyboardStore — estado inicial', () => {
  beforeEach(() => useStoryboardStore.setState(INITIAL))

  it('items inicial é array vazio', () =>
    expect(useStoryboardStore.getState().items).toHaveLength(0))

  it('checkedIds inicial é array vazio', () =>
    expect(useStoryboardStore.getState().checkedIds).toHaveLength(0))
})

describe('storyboardStore — addItem', () => {
  beforeEach(() => useStoryboardStore.setState(INITIAL))

  it('adiciona um item com id e createdAt gerados', () => {
    useStoryboardStore.getState().addItem(makeItem())
    const items = useStoryboardStore.getState().items
    expect(items).toHaveLength(1)
    expect(items[0]!.id).toBeTruthy()
    expect(items[0]!.createdAt).toBeGreaterThan(0)
  })

  it('preserva os campos do item', () => {
    useStoryboardStore.getState().addItem(makeItem())
    const item = useStoryboardStore.getState().items[0]!
    expect(item.name).toBe('crop-1.jpg')
    expect(item.width).toBe(100)
    expect(item.height).toBe(80)
  })

  it('acumula múltiplos itens em ordem de inserção', () => {
    useStoryboardStore.getState().addItem({ ...makeItem(), name: 'a.jpg' })
    useStoryboardStore.getState().addItem({ ...makeItem(), name: 'b.jpg' })
    const names = useStoryboardStore.getState().items.map((i) => i.name)
    expect(names).toEqual(['a.jpg', 'b.jpg'])
  })
})

describe('storyboardStore — removeItem', () => {
  beforeEach(() => useStoryboardStore.setState(INITIAL))

  it('remove o item pelo id', () => {
    useStoryboardStore.getState().addItem(makeItem())
    const id = useStoryboardStore.getState().items[0]!.id
    useStoryboardStore.getState().removeItem(id)
    expect(useStoryboardStore.getState().items).toHaveLength(0)
  })

  it('também desmarca o item removido', () => {
    useStoryboardStore.getState().addItem(makeItem())
    const id = useStoryboardStore.getState().items[0]!.id
    useStoryboardStore.getState().toggleChecked(id)
    useStoryboardStore.getState().removeItem(id)
    expect(useStoryboardStore.getState().checkedIds).toEqual([])
  })
})

describe('storyboardStore — toggleChecked e clear', () => {
  beforeEach(() => useStoryboardStore.setState(INITIAL))

  it('marca e desmarca', () => {
    useStoryboardStore.getState().toggleChecked('a')
    expect(useStoryboardStore.getState().checkedIds).toEqual(['a'])
    useStoryboardStore.getState().toggleChecked('a')
    expect(useStoryboardStore.getState().checkedIds).toEqual([])
  })

  it('clear esvazia items e checkedIds', () => {
    useStoryboardStore.getState().addItem(makeItem())
    useStoryboardStore.getState().toggleChecked('a')
    useStoryboardStore.getState().clear()
    expect(useStoryboardStore.getState().items).toHaveLength(0)
    expect(useStoryboardStore.getState().checkedIds).toHaveLength(0)
  })
})
