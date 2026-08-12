import type { Region } from '../types/weather'

export type RegionResolveIntent = 'map-center' | 'click' | 'explicit'

export interface RegionResolveOptions {
  intent?: RegionResolveIntent
  includeNearest?: boolean
}

export class RegionResolver {
  static resolve(lng: number, lat: number, regions: Region[], options: RegionResolveOptions = {}): Region | null {
    const normalizedLng = normalizeLongitude(lng)
    const directMatch = regions.find((region) => contains(region, normalizedLng, lat))
    if (directMatch) return directMatch

    if (!shouldUseNearest(options)) return null

    return nearestRegion(normalizedLng, lat, regions)
  }

  static resolveMapCenter(lng: number, lat: number, regions: Region[]): Region | null {
    return RegionResolver.resolve(lng, lat, regions, { intent: 'map-center' })
  }

  static resolveClick(lng: number, lat: number, regions: Region[]): Region | null {
    return RegionResolver.resolve(lng, lat, regions, { intent: 'click', includeNearest: true })
  }

  static resolveExplicitRegion(regionKey: string, regions: Region[]): Region | null {
    return regions.find((region) => region.regionKey === regionKey) ?? null
  }
}

function contains(region: Region, lng: number, lat: number): boolean {
  const [west, south, east, north] = region.bbox
  return lng >= west && lng <= east && lat >= south && lat <= north
}

function nearestRegion(lng: number, lat: number, regions: Region[]): Region | null {
  let best: { region: Region; distance: number } | null = null
  for (const region of regions) {
    const distance = haversineKm(lng, lat, region.lon, region.lat)
    if (!best || distance < best.distance) best = { region, distance }
  }

  return best && best.distance <= 900 ? best.region : null
}

function shouldUseNearest(options: RegionResolveOptions): boolean {
  if (typeof options.includeNearest === 'boolean') return options.includeNearest
  return options.intent === 'click' || options.intent === 'explicit'
}

function normalizeLongitude(lng: number): number {
  return ((((lng + 180) % 360) + 360) % 360) - 180
}

function haversineKm(lonA: number, latA: number, lonB: number, latB: number): number {
  const radiusKm = 6371
  const dLat = toRadians(latB - latA)
  const dLon = toRadians(lonB - lonA)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(latA)) * Math.cos(toRadians(latB)) * Math.sin(dLon / 2) ** 2

  return 2 * radiusKm * Math.asin(Math.min(1, Math.sqrt(a)))
}

function toRadians(value: number): number {
  return (value * Math.PI) / 180
}
