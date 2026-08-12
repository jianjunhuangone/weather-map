import { createFallbackPointLocationLabel, resolveNearbyPlaceLabel } from '../../region/pointLocationLabel'
import { fetchJson } from './http'

export interface ReverseGeocodeParams {
  lat: number
  lon: number
  signal?: AbortSignal
}

interface NominatimReverseResponse {
  name?: string
  display_name?: string
  address?: {
    amenity?: string
    attraction?: string
    building?: string
    road?: string
    railway?: string
    tourism?: string
    city_district?: string
    district?: string
    neighbourhood?: string
    suburb?: string
    village?: string
    town?: string
    city?: string
    county?: string
    state?: string
    country?: string
  }
}

const reverseGeocodeCache = new Map<string, string>()

export async function resolvePointLocationLabel(params: ReverseGeocodeParams): Promise<string> {
  const key = createCoordinateKey(params.lat, params.lon)
  const cached = reverseGeocodeCache.get(key)
  if (cached) return cached

  const nearby = resolveNearbyPlaceLabel(params.lat, params.lon)
  if (nearby) {
    reverseGeocodeCache.set(key, nearby)
    return nearby
  }

  try {
    const label = formatNominatimLabel(await fetchNominatimReverse(params))
    if (label) {
      reverseGeocodeCache.set(key, label)
      return label
    }
  } catch {
    // Reverse geocoding is best-effort display data. Weather popup must still render.
  }

  return createFallbackPointLocationLabel(params.lat, params.lon)
}

export function resetReverseGeocodeCacheForTests(): void {
  reverseGeocodeCache.clear()
}

async function fetchNominatimReverse(params: ReverseGeocodeParams): Promise<NominatimReverseResponse> {
  const url = new URL('https://nominatim.openstreetmap.org/reverse')
  url.searchParams.set('format', 'jsonv2')
  url.searchParams.set('lat', String(params.lat))
  url.searchParams.set('lon', String(params.lon))
  url.searchParams.set('zoom', '16')
  url.searchParams.set('addressdetails', '1')
  url.searchParams.set('accept-language', 'zh-CN,zh,en')

  return fetchJson<NominatimReverseResponse>(url.toString(), {
    signal: params.signal,
    timeoutMs: 4500,
    retries: 0,
  })
}

function formatNominatimLabel(response: NominatimReverseResponse): string {
  const address = response.address
  const primary = firstNonEmpty([
    response.name,
    address?.amenity,
    address?.attraction,
    address?.building,
    address?.tourism,
    address?.railway,
    address?.road,
    address?.neighbourhood,
    address?.suburb,
    address?.city_district,
    address?.district,
    address?.village,
    address?.town,
    address?.city,
  ])
  const locality = firstNonEmpty([address?.city, address?.town, address?.village, address?.county])
  const area = firstNonEmpty([address?.state, address?.country])

  if (primary && locality && !samePlace(primary, locality)) return `${primary} · ${locality}`
  if (primary && area && !samePlace(primary, area)) return `${primary} · ${area}`
  if (primary) return primary
  if (locality && area && !samePlace(locality, area)) return `${locality} · ${area}`
  if (locality) return locality
  if (area) return area

  return compactDisplayName(response.display_name)
}

function compactDisplayName(value?: string): string {
  if (!value) return ''
  return value
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, 2)
    .join(' · ')
}

function createCoordinateKey(lat: number, lon: number): string {
  return `${lat.toFixed(4)},${lon.toFixed(4)}`
}

function firstNonEmpty(values: Array<string | undefined>): string {
  return values.find((value) => Boolean(value?.trim()))?.trim() ?? ''
}

function samePlace(a: string, b: string): boolean {
  return normalizePlaceName(a) === normalizePlaceName(b)
}

function normalizePlaceName(value: string): string {
  return value.trim().replace(/\s+/g, '').replace(/[市县区省州府郡]/g, '').toLowerCase()
}
