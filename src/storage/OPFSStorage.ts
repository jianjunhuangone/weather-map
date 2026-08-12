import type { WeatherGrid } from '../types/weather'
import { dataKeyToPath } from '../utils/dataKey'
import { CacheIndex } from './CacheIndex'

interface OpfsWritableStream {
  write(data: string): Promise<void>
  close(): Promise<void>
}

interface OpfsFileHandle {
  getFile(): Promise<File>
  createWritable(): Promise<OpfsWritableStream>
}

interface OpfsDirectoryHandle {
  getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<OpfsDirectoryHandle>
  getFileHandle(name: string, options?: { create?: boolean }): Promise<OpfsFileHandle>
}

type NavigatorWithOpfs = Navigator & {
  storage?: StorageManager & {
    getDirectory?: () => Promise<OpfsDirectoryHandle>
  }
}

const ROOT_DIR = 'weather-cache'

export class OPFSStorage {
  #cacheIndex: CacheIndex

  constructor(cacheIndex = new CacheIndex()) {
    this.#cacheIndex = cacheIndex
  }

  isSupported(): boolean {
    const storage = (navigator as NavigatorWithOpfs).storage
    return typeof storage?.getDirectory === 'function'
  }

  async read(key: string): Promise<WeatherGrid | null> {
    if (!this.isSupported()) return null

    try {
      const { directory, fileName } = await this.resolvePath(key, false)
      if (!directory) return null

      const fileHandle = await directory.getFileHandle(fileName)
      const file = await fileHandle.getFile()
      return JSON.parse(await file.text()) as WeatherGrid
    } catch {
      return null
    }
  }

  async write(key: string, grid: WeatherGrid): Promise<void> {
    if (!this.isSupported()) return

    const { directory, fileName, path } = await this.resolvePath(key, true)
    if (!directory) return

    const fileHandle = await directory.getFileHandle(fileName, { create: true })
    const writable = await fileHandle.createWritable()
    await writable.write(JSON.stringify(grid))
    await writable.close()

    this.#cacheIndex.set({
      key,
      path,
      createdAt: grid.meta.createdAt,
      expiresAt: grid.meta.expiresAt,
    })
  }

  getIndexEntry(key: string) {
    return this.#cacheIndex.get(key)
  }

  async resolvePath(key: string, create: boolean): Promise<{ directory: OpfsDirectoryHandle | null; fileName: string; path: string }> {
    const storage = (navigator as NavigatorWithOpfs).storage
    const path = dataKeyToPath(key)
    const segments = path.split('/')
    const fileName = segments.pop() ?? `${key}.json`

    if (!storage?.getDirectory) return { directory: null, fileName, path }

    let directory = await storage.getDirectory()
    directory = await directory.getDirectoryHandle(ROOT_DIR, { create })
    for (const segment of segments) {
      directory = await directory.getDirectoryHandle(segment, { create })
    }

    return { directory, fileName, path }
  }
}
