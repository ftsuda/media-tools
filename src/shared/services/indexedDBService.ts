let db: IDBDatabase | null = null

export const indexedDBService = {
  reset() {
    db = null
  },

  open(name: string, version: number, storeNames: string[]): Promise<void> {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(name, version)

      req.onupgradeneeded = () => {
        const d = req.result
        for (const storeName of storeNames) {
          if (!d.objectStoreNames.contains(storeName)) {
            d.createObjectStore(storeName)
          }
        }
      }

      req.onsuccess = () => {
        db = req.result
        resolve()
      }

      req.onerror = () => reject(req.error)
    })
  },

  put<T>(storeName: string, key: IDBValidKey, value: T): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!db) return reject(new Error('DB not open'))
      const tx = db.transaction(storeName, 'readwrite')
      const store = tx.objectStore(storeName)
      const req = store.put(value, key)
      req.onsuccess = () => resolve()
      req.onerror = () => reject(req.error)
    })
  },

  get<T>(storeName: string, key: IDBValidKey): Promise<T | null> {
    return new Promise((resolve, reject) => {
      if (!db) return reject(new Error('DB not open'))
      const tx = db.transaction(storeName, 'readonly')
      const store = tx.objectStore(storeName)
      const req = store.get(key)
      req.onsuccess = () => resolve(req.result ?? null)
      req.onerror = () => reject(req.error)
    })
  },

  getAll<T>(storeName: string): Promise<T[]> {
    return new Promise((resolve, reject) => {
      if (!db) return reject(new Error('DB not open'))
      const tx = db.transaction(storeName, 'readonly')
      const store = tx.objectStore(storeName)
      const req = store.getAll()
      req.onsuccess = () => resolve(req.result as T[])
      req.onerror = () => reject(req.error)
    })
  },

  delete(storeName: string, key: IDBValidKey): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!db) return reject(new Error('DB not open'))
      const tx = db.transaction(storeName, 'readwrite')
      const store = tx.objectStore(storeName)
      const req = store.delete(key)
      req.onsuccess = () => resolve()
      req.onerror = () => reject(req.error)
    })
  },
}
