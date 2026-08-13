import type { Region } from '../types/weather'

interface NearbyPlace {
  name: string
  context: string
  lat: number
  lon: number
  radiusKm: number
}

interface AreaFallback {
  name: string
  context: string
  west: number
  east: number
  south: number
  north: number
}

interface AdministrativeFallback {
  name: string
  context: string
  west: number
  east: number
  south: number
  north: number
}

const NEARBY_PLACES: NearbyPlace[] = [
  { name: '南昌市', context: '江西省', lat: 28.682, lon: 115.858, radiusKm: 70 },
  { name: '北京市', context: '中国', lat: 39.9042, lon: 116.4074, radiusKm: 90 },
  { name: '上海市', context: '中国', lat: 31.2304, lon: 121.4737, radiusKm: 80 },
  { name: '奉节县', context: '重庆市', lat: 31.0185, lon: 109.4642, radiusKm: 55 },
  { name: '巫山县', context: '重庆市', lat: 31.0746, lon: 109.8788, radiusKm: 55 },
  { name: '万州区', context: '重庆市', lat: 30.8079, lon: 108.4087, radiusKm: 65 },
  { name: '石柱土家族自治县', context: '重庆市', lat: 29.9997, lon: 108.1141, radiusKm: 60 },
  { name: '利川市', context: '湖北省', lat: 30.291, lon: 108.9364, radiusKm: 65 },
  { name: '恩施市', context: '湖北省', lat: 30.2722, lon: 109.4882, radiusKm: 70 },
  { name: '巴东县', context: '湖北省', lat: 31.0418, lon: 110.3408, radiusKm: 55 },
  { name: '重庆市', context: '中国', lat: 29.563, lon: 106.5516, radiusKm: 90 },
  { name: '成都市', context: '四川省', lat: 30.5728, lon: 104.0668, radiusKm: 90 },
  { name: '广州市', context: '广东省', lat: 23.1291, lon: 113.2644, radiusKm: 90 },
  { name: '深圳市', context: '广东省', lat: 22.5431, lon: 114.0579, radiusKm: 70 },
  { name: '杭州市', context: '浙江省', lat: 30.2741, lon: 120.1551, radiusKm: 80 },
  { name: '南京市', context: '江苏省', lat: 32.0603, lon: 118.7969, radiusKm: 80 },
  { name: '苏州市', context: '江苏省', lat: 31.2989, lon: 120.5853, radiusKm: 65 },
  { name: '合肥市', context: '安徽省', lat: 31.8206, lon: 117.2272, radiusKm: 80 },
  { name: '武汉市', context: '湖北省', lat: 30.5928, lon: 114.3055, radiusKm: 90 },
  { name: '长沙市', context: '湖南省', lat: 28.2282, lon: 112.9388, radiusKm: 85 },
  { name: '郑州市', context: '河南省', lat: 34.7466, lon: 113.6254, radiusKm: 85 },
  { name: '西安市', context: '陕西省', lat: 34.3416, lon: 108.9398, radiusKm: 80 },
  { name: '济南市', context: '山东省', lat: 36.6512, lon: 117.1201, radiusKm: 80 },
  { name: '青岛市', context: '山东省', lat: 36.0671, lon: 120.3826, radiusKm: 70 },
  { name: '厦门市', context: '福建省', lat: 24.4798, lon: 118.0894, radiusKm: 60 },
  { name: '福州市', context: '福建省', lat: 26.0745, lon: 119.2965, radiusKm: 70 },
  { name: '香港', context: '中国', lat: 22.3193, lon: 114.1694, radiusKm: 45 },
  { name: '台北', context: '中国台湾', lat: 25.033, lon: 121.5654, radiusKm: 55 },
  { name: '东京', context: '日本', lat: 35.6762, lon: 139.6503, radiusKm: 80 },
  { name: '大阪', context: '日本', lat: 34.6937, lon: 135.5023, radiusKm: 60 },
  { name: '首尔', context: '韩国', lat: 37.5665, lon: 126.978, radiusKm: 70 },
  { name: '新加坡', context: '新加坡', lat: 1.3521, lon: 103.8198, radiusKm: 45 },
  { name: '曼谷', context: '泰国', lat: 13.7563, lon: 100.5018, radiusKm: 75 },
  { name: '伦敦', context: '英国', lat: 51.5072, lon: -0.1276, radiusKm: 80 },
  { name: '巴黎', context: '法国', lat: 48.8566, lon: 2.3522, radiusKm: 70 },
  { name: '纽约', context: '美国', lat: 40.7128, lon: -74.006, radiusKm: 80 },
  { name: '洛杉矶', context: '美国', lat: 34.0522, lon: -118.2437, radiusKm: 90 },
  { name: '悉尼', context: '澳大利亚', lat: -33.8688, lon: 151.2093, radiusKm: 80 },
]

const AREA_FALLBACKS: AreaFallback[] = [
  { name: '重庆东部', context: '中国', west: 107.4, east: 110.3, south: 28.8, north: 31.6 },
  { name: '鄂西地区', context: '湖北省', west: 108.2, east: 111.5, south: 29.0, north: 32.0 },
  { name: '川渝地区', context: '中国', west: 102.0, east: 110.5, south: 27.5, north: 32.5 },
  { name: '长三角地区', context: '中国', west: 116.0, east: 123.0, south: 29.0, north: 33.5 },
  { name: '珠三角地区', context: '中国', west: 112.0, east: 115.5, south: 21.5, north: 24.2 },
  { name: '华北地区', context: '中国', west: 113.0, east: 119.5, south: 37.0, north: 41.8 },
  { name: '华中地区', context: '中国', west: 110.0, east: 116.5, south: 27.0, north: 33.5 },
  { name: '华南地区', context: '中国', west: 108.0, east: 119.5, south: 20.0, north: 26.5 },
  { name: '中国西南地区', context: '中国', west: 97.0, east: 110.5, south: 21.0, north: 34.0 },
  { name: '日本本州附近', context: '日本', west: 135.0, east: 142.5, south: 33.0, north: 39.0 },
  { name: '朝鲜半岛附近', context: '东亚', west: 124.0, east: 131.5, south: 33.0, north: 39.5 },
  { name: '西欧地区', context: '欧洲', west: -6.5, east: 8.5, south: 43.0, north: 54.5 },
  { name: '美国东北部', context: '美国', west: -80.0, east: -69.0, south: 38.0, north: 45.5 },
]

const ADMINISTRATIVE_FALLBACKS: AdministrativeFallback[] = [
  { name: '河北省', context: '中国', west: 113.3, east: 119.9, south: 36.0, north: 42.7 },
  { name: '山东省', context: '中国', west: 114.8, east: 122.8, south: 34.4, north: 38.5 },
  { name: '河南省', context: '中国', west: 110.3, east: 116.7, south: 31.3, north: 36.4 },
  { name: '湖北省', context: '中国', west: 108.0, east: 116.2, south: 29.0, north: 33.3 },
  { name: '湖南省', context: '中国', west: 108.8, east: 114.3, south: 24.6, north: 30.2 },
  { name: '广东省', context: '中国', west: 109.6, east: 117.3, south: 20.1, north: 25.6 },
  { name: '广西壮族自治区', context: '中国', west: 104.4, east: 112.1, south: 20.9, north: 26.4 },
  { name: '福建省', context: '中国', west: 115.8, east: 120.7, south: 23.5, north: 28.4 },
  { name: '海南省', context: '中国', west: 108.5, east: 111.2, south: 18.0, north: 20.2 },
]

const LAND_HINT_BOXES = [
  { west: 73, east: 135, south: 18, north: 54 },
  { west: 129, east: 146, south: 30, north: 46 },
  { west: 124, east: 132, south: 33, north: 39 },
  { west: 68, east: 97, south: 7, north: 36 },
  { west: -11, east: 40, south: 35, north: 61 },
  { west: -125, east: -66, south: 24, north: 50 },
]

export function createFallbackPointLocationLabel(lat: number, lon: number, region?: Region | null): string {
  const nearby = resolveNearbyPlaceLabel(lat, lon)
  if (nearby) return nearby

  const regionLabel = createRegionFallbackLabel(lat, lon, region)
  if (regionLabel) return regionLabel

  const administrative = resolveAdministrativeFallbackLabel(lat, lon)
  if (administrative) return administrative

  const area = resolveAreaFallbackLabel(lat, lon)
  if (area) return area

  const prefix = isLikelyOpenWater(lat, lon) ? '附近海域' : '附近地区'
  return `${prefix} ${formatCoordinate(lat, 'lat')}, ${formatCoordinate(lon, 'lon')}`
}

export function resolveNearbyPlaceLabel(lat: number, lon: number): string {
  const candidate = NEARBY_PLACES.map((place) => ({
    place,
    distanceKm: distanceKm(lat, lon, place.lat, place.lon),
  }))
    .filter(({ place, distanceKm }) => distanceKm <= place.radiusKm)
    .sort((a, b) => a.distanceKm - b.distanceKm)[0]?.place

  return candidate ? `${candidate.name} · ${candidate.context}` : ''
}

export function resolveAreaFallbackLabel(lat: number, lon: number): string {
  const candidate = AREA_FALLBACKS.find((area) => lon >= area.west && lon <= area.east && lat >= area.south && lat <= area.north)
  return candidate ? `${candidate.name} · ${candidate.context}` : ''
}

export function resolveAdministrativeFallbackLabel(lat: number, lon: number): string {
  const candidate = ADMINISTRATIVE_FALLBACKS.find(
    (area) => lon >= area.west && lon <= area.east && lat >= area.south && lat <= area.north,
  )
  return candidate ? `${candidate.name} · ${candidate.context}` : ''
}

function formatCoordinate(value: number, axis: 'lat' | 'lon'): string {
  const suffix = axis === 'lat' ? (value >= 0 ? 'N' : 'S') : value >= 0 ? 'E' : 'W'
  return `${Math.abs(value).toFixed(3)}\u00b0${suffix}`
}

function createRegionFallbackLabel(lat: number, lon: number, region?: Region | null): string {
  if (!region) return ''
  if (!isInsideExpandedBbox(lat, lon, region.bbox, 0.75)) return ''
  const context = region.province || region.country
  return context && context !== region.name ? `${region.name} · ${context}` : region.name
}

function isInsideExpandedBbox(lat: number, lon: number, bbox: [number, number, number, number], padding: number): boolean {
  const [west, south, east, north] = bbox
  return lon >= west - padding && lon <= east + padding && lat >= south - padding && lat <= north + padding
}

function isLikelyOpenWater(lat: number, lon: number): boolean {
  return !LAND_HINT_BOXES.some((box) => lon >= box.west && lon <= box.east && lat >= box.south && lat <= box.north)
}

function distanceKm(latA: number, lonA: number, latB: number, lonB: number): number {
  const radiusKm = 6371
  const dLat = toRadians(latB - latA)
  const dLon = toRadians(lonB - lonA)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(latA)) * Math.cos(toRadians(latB)) * Math.sin(dLon / 2) ** 2
  return radiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

function toRadians(value: number): number {
  return (value * Math.PI) / 180
}
