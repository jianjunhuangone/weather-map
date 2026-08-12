import { describe, expect, it } from 'vitest'
import { CacheIndex, type AsyncCacheIndexDriver, type CacheIndexEntry, type SyncCacheIndexDriver } from './CacheIndex'

const entry: CacheIndexEntry = {
  key: 'gfs:global:wind:surface:2026-08-11T00:00:00.000Z',
  path: 'global/gfs/wind/surface/2026-08-11T00-00-00.000Z.json',
  createdAt: '2026-08-11T00:00:00.000Z',
  expiresAt: '2026-08-11T01:00:00.000Z',
}

describe('CacheIndex', () => {
  it('hydrates metadata from IndexedDB driver without blocking the sync API', async () => {
    const asyncDriver = new MemoryAsyncDriver({
      [entry.key]: {
        path: entry.path,
        createdAt: entry.createdAt,
        expiresAt: entry.expiresAt,
      },
    })
    const index = new CacheIndex({
      syncDriver: new MemorySyncDriver(),
      asyncDriver,
    })

    expect(index.get(entry.key)).toBeNull()

    await index.ready()

    expect(index.get(entry.key)).toEqual(entry)
  })

  it('keeps synchronous localStorage-compatible fallback when IndexedDB is unavailable', () => {
    const syncDriver = new MemorySyncDriver()
    const index = new CacheIndex({
      syncDriver,
      asyncDriver: null,
    })

    index.set(entry)

    const reloaded = new CacheIndex({
      syncDriver,
      asyncDriver: null,
      autoHydrate: false,
    })
    expect(reloaded.get(entry.key)).toEqual(entry)
  })

  it('does not let broken IndexedDB persistence break cache index reads', async () => {
    const syncDriver = new MemorySyncDriver()
    const index = new CacheIndex({
      syncDriver,
      asyncDriver: new ThrowingAsyncDriver(),
    })

    index.set(entry)
    await index.ready()

    expect(index.get(entry.key)).toEqual(entry)
    expect(syncDriver.read()).toEqual({
      [entry.key]: {
        path: entry.path,
        createdAt: entry.createdAt,
        expiresAt: entry.expiresAt,
      },
    })
  })

  it('ignores damaged metadata instead of crashing the cache path', async () => {
    const syncDriver = new DamagedSyncDriver()
    const asyncDriver = new MemoryAsyncDriver({
      damaged: {
        path: '',
        createdAt: 'not-a-date',
        expiresAt: 'still-not-a-date',
      },
    })
    const index = new CacheIndex({
      syncDriver,
      asyncDriver,
    })

    await index.ready()

    expect(index.get('damaged')).toBeNull()
    expect(index.toJSON()).toEqual({})
  })

  it('filters invalid entries before writing metadata snapshots', () => {
    const syncDriver = new MemorySyncDriver()
    const index = new CacheIndex({
      syncDriver,
      asyncDriver: null,
    })

    index.set({ ...entry, expiresAt: 'not-a-date' })

    expect(index.get(entry.key)).toBeNull()
    expect(syncDriver.read()).toBeNull()
  })
})

class MemorySyncDriver implements SyncCacheIndexDriver {
  #value: Record<string, Omit<CacheIndexEntry, 'key'>> | null = null

  read(): Record<string, Omit<CacheIndexEntry, 'key'>> | null {
    return this.#value ? { ...this.#value } : null
  }

  write(value: Record<string, Omit<CacheIndexEntry, 'key'>>): void {
    this.#value = { ...value }
  }
}

class MemoryAsyncDriver implements AsyncCacheIndexDriver {
  #value: Record<string, Omit<CacheIndexEntry, 'key'>> | null

  constructor(value: Record<string, Omit<CacheIndexEntry, 'key'>> | null = null) {
    this.#value = value
  }

  async read(): Promise<Record<string, Omit<CacheIndexEntry, 'key'>> | null> {
    return this.#value ? { ...this.#value } : null
  }

  async write(value: Record<string, Omit<CacheIndexEntry, 'key'>>): Promise<void> {
    this.#value = { ...value }
  }
}

class ThrowingAsyncDriver implements AsyncCacheIndexDriver {
  async read(): Promise<Record<string, Omit<CacheIndexEntry, 'key'>> | null> {
    throw new Error('IndexedDB unavailable')
  }

  async write(): Promise<void> {
    throw new Error('IndexedDB unavailable')
  }
}

class DamagedSyncDriver implements SyncCacheIndexDriver {
  read(): Record<string, Omit<CacheIndexEntry, 'key'>> | null {
    throw new Error('damaged localStorage JSON')
  }

  write(): void {
    throw new Error('localStorage quota exceeded')
  }
}
