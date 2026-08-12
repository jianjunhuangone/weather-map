import type { WeatherGrid, WeatherRequest, WindGrid } from '../../types/weather'

export function isWindGrid(grid: unknown): grid is WindGrid {
  if (!grid || typeof grid !== 'object') return false
  const candidate = grid as Partial<WindGrid>
  return Array.isArray(candidate.u) && Array.isArray(candidate.v)
}

export function isValidWeatherGrid(grid: unknown, request?: WeatherRequest): grid is WeatherGrid {
  if (!grid || typeof grid !== 'object' || !('meta' in grid)) return false
  const candidate = grid as WeatherGrid
  const { meta } = candidate

  if (meta.schemaVersion !== '1.0') return false
  if (!meta.regionKey || !meta.model || !meta.variable || !meta.level || !meta.forecastTime) return false
  if (!Number.isFinite(meta.nx) || !Number.isFinite(meta.ny) || meta.nx <= 0 || meta.ny <= 0) return false
  if (request) {
    if (meta.regionKey !== request.regionKey) return false
    if (meta.model !== request.model) return false
    if (meta.variable !== request.variable) return false
    if (meta.level !== request.level) return false
  }

  const expectedLength = meta.nx * meta.ny
  if (isWindGrid(candidate)) {
    return candidate.u.length === expectedLength && candidate.v.length === expectedLength
  }

  return Array.isArray(candidate.data) && candidate.data.length === expectedLength
}

export function isFreshWeatherGrid(grid: WeatherGrid, now = new Date()): boolean {
  return new Date(grid.meta.expiresAt).getTime() > now.getTime()
}
