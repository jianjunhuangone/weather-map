export interface CacheIndexEntry {
  key: string
  path: string
  createdAt: string
  expiresAt: string
}

type SerializedCacheIndex = Record<string, Omit<CacheIndexEntry, 'key'>>

export interface SyncCacheIndexDriver {
  read(): SerializedCacheIndex | null
  write(value: SerializedCacheIndex): void
}

export interface AsyncCacheIndexDriver {
  read(): Promise<SerializedCacheIndex | null>
  write(value: SerializedCacheIndex): Promise<void>
}

interface CacheIndexOptions {
  syncDriver?: SyncCacheIndexDriver | null
  asyncDriver?: AsyncCacheIndexDriver | null
  autoHydrate?: boolean
}

const STORAGE_KEY = 'map-cloud-weather-cache-index-v1'
const IDB_DATABASE_NAME = 'map-cloud-weather-cache-index'
const IDB_STORE_NAME = 'entries'
const IDB_DATABASE_VERSION = 1

export class CacheIndex {
  private readonly entries = new Map<string, CacheIndexEntry>()
  private readonly syncDriver: SyncCacheIndexDriver | null
  private readonly asyncDriver: AsyncCacheIndexDriver | null
  private loaded = false
  private hydratePromise: Promise<void> | null = null

  constructor(options: CacheIndexOptions = {}) {
    this.syncDriver = options.syncDriver === undefined ? createLocalStorageDriver() : options.syncDriver
    this.asyncDriver = options.asyncDriver === undefined ? createIndexedDbDriver() : options.asyncDriver
    if (options.autoHydrate !== false) this.startHydration()
  }

  get(key: string): CacheIndexEntry | null {
    this.load()
    return this.entries.get(key) ?? null
  }

  set(entry: CacheIndexEntry): void {
    this.load()
    if (!isValidEntry(entry)) return
    this.entries.set(entry.key, entry)
    this.save()
  }

  delete(key: string): void {
    this.load()
    this.entries.delete(key)
    this.save()
  }

  toJSON(): SerializedCacheIndex {
    this.load()
    return serializeEntries(this.entries)
  }

  async ready(): Promise<void> {
    this.load()
    await this.startHydration()
  }

  private load(): void {
    if (this.loaded) return
    this.loaded = true

    try {
      mergeSerializedEntries(this.entries, this.syncDriver?.read() ?? null)
    } catch {
      this.entries.clear()
    }
  }

  private save(): void {
    const snapshot = serializeEntries(this.entries)

    try {
      this.syncDriver?.write(snapshot)
    } catch {
      // Cache metadata persistence is optional; OPFS remains the source of weather grid bytes.
    }

    void this.persistAsync(snapshot)
  }

  private startHydration(): Promise<void> {
    if (this.hydratePromise) return this.hydratePromise
    this.hydratePromise = this.hydrateFromAsyncDriver()
    return this.hydratePromise
  }

  private async hydrateFromAsyncDriver(): Promise<void> {
    if (!this.asyncDriver) return

    try {
      const value = await this.asyncDriver.read()
      this.load()
      const changed = mergeSerializedEntries(this.entries, value, { preserveExisting: true })
      if (changed) this.save()
    } catch {
      // Broken or unavailable IndexedDB must not break weather rendering/cache reads.
    }
  }

  private async persistAsync(snapshot: SerializedCacheIndex): Promise<void> {
    try {
      await this.asyncDriver?.write(snapshot)
    } catch {
      // IndexedDB is a metadata optimization; localStorage/in-memory index continues to work.
    }
  }
}

export class LocalStorageCacheIndexDriver implements SyncCacheIndexDriver {
  private readonly storage: Storage
  private readonly key: string

  constructor(storage: Storage, key = STORAGE_KEY) {
    this.storage = storage
    this.key = key
  }

  read(): SerializedCacheIndex | null {
    const raw = this.storage.getItem(this.key)
    if (!raw) return null
    return parseSerializedIndex(raw)
  }

  write(value: SerializedCacheIndex): void {
    this.storage.setItem(this.key, JSON.stringify(value))
  }
}

export class IndexedDbCacheIndexDriver implements AsyncCacheIndexDriver {
  private readonly indexedDb: IDBFactory

  constructor(indexedDb: IDBFactory) {
    this.indexedDb = indexedDb
  }

  async read(): Promise<SerializedCacheIndex | null> {
    const database = await this.open()
    try {
      return await new Promise<SerializedCacheIndex | null>((resolve, reject) => {
        const transaction = database.transaction(IDB_STORE_NAME, 'readonly')
        const request = transaction.objectStore(IDB_STORE_NAME).getAll()
        request.onsuccess = () => {
          const entries = new Map<string, CacheIndexEntry>()
          for (const value of request.result as unknown[]) {
            if (isValidEntry(value)) entries.set(value.key, value)
          }
          resolve(serializeEntries(entries))
        }
        request.onerror = () => reject(request.error ?? new Error('IndexedDB cache index read failed'))
      })
    } finally {
      database.close()
    }
  }

  async write(value: SerializedCacheIndex): Promise<void> {
    const database = await this.open()
    try {
      await new Promise<void>((resolve, reject) => {
        const transaction = database.transaction(IDB_STORE_NAME, 'readwrite')
        const store = transaction.objectStore(IDB_STORE_NAME)
        store.clear()
        for (const entry of deserializeEntries(value)) {
          store.put(entry)
        }
        transaction.oncomplete = () => resolve()
        transaction.onerror = () => reject(transaction.error ?? new Error('IndexedDB cache index write failed'))
        transaction.onabort = () => reject(transaction.error ?? new Error('IndexedDB cache index write aborted'))
      })
    } finally {
      database.close()
    }
  }

  private open(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = this.indexedDb.open(IDB_DATABASE_NAME, IDB_DATABASE_VERSION)
      request.onupgradeneeded = () => {
        const database = request.result
        if (!database.objectStoreNames.contains(IDB_STORE_NAME)) {
          database.createObjectStore(IDB_STORE_NAME, { keyPath: 'key' })
        }
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error ?? new Error('IndexedDB cache index open failed'))
      request.onblocked = () => reject(new Error('IndexedDB cache index open blocked'))
    })
  }
}

function createLocalStorageDriver(): SyncCacheIndexDriver | null {
  try {
    return typeof localStorage === 'undefined' ? null : new LocalStorageCacheIndexDriver(localStorage)
  } catch {
    return null
  }
}

function createIndexedDbDriver(): AsyncCacheIndexDriver | null {
  try {
    return typeof indexedDB === 'undefined' ? null : new IndexedDbCacheIndexDriver(indexedDB)
  } catch {
    return null
  }
}

function parseSerializedIndex(raw: string): SerializedCacheIndex | null {
  const parsed = JSON.parse(raw) as unknown
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
  return parsed as SerializedCacheIndex
}

function mergeSerializedEntries(
  entries: Map<string, CacheIndexEntry>,
  value: SerializedCacheIndex | null,
  options: { preserveExisting?: boolean } = {},
): boolean {
  let changed = false
  for (const entry of deserializeEntries(value)) {
    if (options.preserveExisting && entries.has(entry.key)) continue
    entries.set(entry.key, entry)
    changed = true
  }
  return changed
}

function serializeEntries(entries: Map<string, CacheIndexEntry>): SerializedCacheIndex {
  return [...entries.values()].reduce<SerializedCacheIndex>((accumulator, entry) => {
    if (!isValidEntry(entry)) return accumulator
    const { key, ...value } = entry
    accumulator[key] = value
    return accumulator
  }, {})
}

function deserializeEntries(value: SerializedCacheIndex | null): CacheIndexEntry[] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return []
  return Object.entries(value)
    .map(([key, entry]) => ({ key, ...entry }))
    .filter(isValidEntry)
}

function isValidEntry(value: unknown): value is CacheIndexEntry {
  if (!value || typeof value !== 'object') return false
  const entry = value as Partial<CacheIndexEntry>
  return (
    typeof entry.key === 'string' &&
    entry.key.length > 0 &&
    typeof entry.path === 'string' &&
    entry.path.length > 0 &&
    typeof entry.createdAt === 'string' &&
    Number.isFinite(Date.parse(entry.createdAt)) &&
    typeof entry.expiresAt === 'string' &&
    Number.isFinite(Date.parse(entry.expiresAt))
  )
}
