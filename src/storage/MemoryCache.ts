export class MemoryCache<T> {
  #entries = new Map<string, { value: T; touchedAt: number }>()
  #maxEntries: number

  constructor(maxEntries = 96) {
    this.#maxEntries = maxEntries
  }

  get(key: string): T | null {
    const entry = this.#entries.get(key)
    if (!entry) return null

    entry.touchedAt = Date.now()
    return entry.value
  }

  set(key: string, value: T): void {
    this.#entries.set(key, { value, touchedAt: Date.now() })
    this.evictIfNeeded()
  }

  delete(key: string): void {
    this.#entries.delete(key)
  }

  clear(): void {
    this.#entries.clear()
  }

  evictIfNeeded(): void {
    if (this.#entries.size <= this.#maxEntries) return

    const oldestKey = [...this.#entries.entries()].sort((left, right) => left[1].touchedAt - right[1].touchedAt)[0]?.[0]
    if (oldestKey) this.#entries.delete(oldestKey)
  }
}
