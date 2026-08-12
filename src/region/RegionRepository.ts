import type { Region } from '../types/weather'

const REGIONS_URL = `${import.meta.env.BASE_URL}weather-data/regions.json`

const DEFAULT_REGIONS: Region[] = [
  {
    regionKey: 'cn_jiangxi_nanchang',
    name: 'Nanchang',
    country: 'CN',
    province: 'Jiangxi',
    bbox: [115.27, 28.1, 116.58, 29.11],
    lat: 28.682,
    lon: 115.858,
  },
  {
    regionKey: 'cn_fujian_fuzhou',
    name: 'Fuzhou',
    country: 'CN',
    province: 'Fujian',
    bbox: [118.08, 25.15, 120.31, 26.49],
    lat: 26.0745,
    lon: 119.2965,
  },
  {
    regionKey: 'jp_kanto_tokyo',
    name: 'Tokyo',
    country: 'JP',
    province: 'Kanto',
    bbox: [138.94, 35.31, 140.88, 36.2],
    lat: 35.6762,
    lon: 139.6503,
  },
]

let regionCache: Region[] | null = null

export class RegionRepository {
  static async load(): Promise<Region[]> {
    if (regionCache) return regionCache

    try {
      const response = await fetch(REGIONS_URL, { cache: 'no-cache' })
      if (!response.ok) throw new Error(`Unable to load regions: ${response.status}`)

      const regions = (await response.json()) as Region[]
      regionCache = validateRegions(regions) ? regions : DEFAULT_REGIONS
    } catch {
      regionCache = DEFAULT_REGIONS
    }

    return regionCache
  }

  static async findByKey(regionKey: string): Promise<Region | null> {
    const regions = await this.load()
    return regions.find((region) => region.regionKey === regionKey) ?? null
  }

  static async search(query: string, limit = 8): Promise<Region[]> {
    const normalizedQuery = query.trim().toLowerCase()
    if (!normalizedQuery) return []

    const regions = await this.load()
    return regions
      .filter((region) =>
        [region.regionKey, region.name, region.country, region.province ?? ''].some((value) =>
          value.toLowerCase().includes(normalizedQuery),
        ),
      )
      .slice(0, limit)
  }

  static resetForTests(): void {
    regionCache = null
  }
}

function validateRegions(regions: Region[]): boolean {
  return Array.isArray(regions) && regions.length > 0 && regions.every(isValidRegion)
}

function isValidRegion(region: Region): boolean {
  return (
    typeof region.regionKey === 'string' &&
    typeof region.name === 'string' &&
    typeof region.country === 'string' &&
    Array.isArray(region.bbox) &&
    region.bbox.length === 4 &&
    region.bbox.every(Number.isFinite) &&
    Number.isFinite(region.lat) &&
    Number.isFinite(region.lon)
  )
}
