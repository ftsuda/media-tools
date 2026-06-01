// T082 — indexedDBService: open/get/put/delete/getAll como Promises (fake-indexeddb)
import 'fake-indexeddb/auto'
import { indexedDBService } from './indexedDBService'

const DB_NAME = 'test-db'
const STORE = 'items'

beforeEach(async () => {
  // Recriar instância limpa a cada teste
  indexedDBService.reset()
})

describe('indexedDBService', () => {
  it('open abre o banco sem erros', async () => {
    await expect(indexedDBService.open(DB_NAME, 1, [STORE])).resolves.not.toThrow()
  })

  it('put salva e get retorna o valor pela chave', async () => {
    await indexedDBService.open(DB_NAME, 1, [STORE])
    await indexedDBService.put(STORE, 'k1', { name: 'Overlay 1' })
    const result = await indexedDBService.get<{ name: string }>(STORE, 'k1')
    expect(result).toEqual({ name: 'Overlay 1' })
  })

  it('get retorna null quando chave não existe', async () => {
    await indexedDBService.open(DB_NAME, 1, [STORE])
    const result = await indexedDBService.get(STORE, 'inexistente')
    expect(result).toBeNull()
  })

  it('getAll retorna todos os registros', async () => {
    await indexedDBService.open(DB_NAME, 1, [STORE])
    await indexedDBService.put(STORE, 'k1', { x: 1 })
    await indexedDBService.put(STORE, 'k2', { x: 2 })
    const all = await indexedDBService.getAll<{ x: number }>(STORE)
    expect(all).toHaveLength(2)
  })

  it('delete remove registro pela chave', async () => {
    await indexedDBService.open(DB_NAME, 1, [STORE])
    await indexedDBService.put(STORE, 'k1', { x: 1 })
    await indexedDBService.delete(STORE, 'k1')
    const result = await indexedDBService.get(STORE, 'k1')
    expect(result).toBeNull()
  })

  it('put sobrescreve valor existente na mesma chave', async () => {
    await indexedDBService.open(DB_NAME, 1, [STORE])
    await indexedDBService.put(STORE, 'k1', { v: 'old' })
    await indexedDBService.put(STORE, 'k1', { v: 'new' })
    const result = await indexedDBService.get<{ v: string }>(STORE, 'k1')
    expect(result?.v).toBe('new')
  })
})
