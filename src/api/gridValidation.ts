import type { WeatherGrid, WeatherGridMeta, WeatherRequest, WindGrid } from '../types/weather'

export interface GridValidationResult {
  ok: boolean
  reason?: string
}

const VARIABLE_RANGES: Record<string, [number, number]> = {
  wind: [-150, 150],
  temperature: [-120, 80],
  rain: [0, 1000],
  clouds: [0, 100],
  pressure: [800, 1200],
  waves: [0, 40],
}

const GLOBAL_OVERLAY_BOUNDS = {
  west: -170,
  east: 170,
  south: -80,
  north: 80,
}

export function validateWeatherGrid(grid: unknown, request?: WeatherRequest): GridValidationResult {
  if (!grid || typeof grid !== 'object' || !('meta' in grid)) {
    return { ok: false, reason: 'missing meta' }
  }

  const candidate = grid as WeatherGrid
  const metaResult = validateMeta(candidate.meta, request)
  if (!metaResult.ok) return metaResult

  const expectedLength = candidate.meta.nx * candidate.meta.ny
  if (isWindGrid(candidate)) {
    return validateSeries(candidate.u, expectedLength, candidate.meta, 'u') && validateSeries(candidate.v, expectedLength, candidate.meta, 'v')
      ? { ok: true }
      : { ok: false, reason: 'invalid wind series' }
  }

  return validateSeries(candidate.data, expectedLength, candidate.meta, 'data')
    ? { ok: true }
    : { ok: false, reason: 'invalid scalar series' }
}

export function isFreshWeatherGrid(grid: WeatherGrid, now = new Date()): boolean {
  const expiresAt = Date.parse(grid.meta.expiresAt)
  return Number.isFinite(expiresAt) && expiresAt > now.getTime()
}

export function isWindGrid(grid: WeatherGrid): grid is WindGrid {
  return 'u' in grid && 'v' in grid
}

function validateMeta(meta: WeatherGridMeta, request?: WeatherRequest): GridValidationResult {
  if (!meta || meta.schemaVersion !== '1.0') return { ok: false, reason: 'unsupported schema' }
  if (!meta.regionKey || !meta.provider || !meta.model || !meta.variable || !meta.level) {
    return { ok: false, reason: 'incomplete identity' }
  }
  if (!meta.run || !meta.forecastTime || !meta.createdAt || !meta.expiresAt) {
    return { ok: false, reason: 'incomplete timestamps' }
  }
  if (!isFiniteDate(meta.run) || !isFiniteDate(meta.forecastTime) || !isFiniteDate(meta.createdAt) || !isFiniteDate(meta.expiresAt)) {
    return { ok: false, reason: 'invalid timestamps' }
  }
  if (!Number.isInteger(meta.nx) || !Number.isInteger(meta.ny) || meta.nx <= 0 || meta.ny <= 0) {
    return { ok: false, reason: 'invalid grid shape' }
  }
  if (![meta.west, meta.east, meta.south, meta.north, meta.resolution, meta.noData].every(Number.isFinite)) {
    return { ok: false, reason: 'invalid geospatial metadata' }
  }
  if (meta.west >= meta.east || meta.south >= meta.north || meta.resolution <= 0) {
    return { ok: false, reason: 'invalid bounds' }
  }

  if (request) {
    if (meta.regionKey !== request.regionKey) return { ok: false, reason: 'region mismatch' }
    if (meta.model !== request.model) return { ok: false, reason: 'model mismatch' }
    if (meta.variable !== request.variable) return { ok: false, reason: 'variable mismatch' }
    if (meta.level !== request.level) return { ok: false, reason: 'level mismatch' }
    if (Date.parse(meta.forecastTime) !== Date.parse(request.forecastTime)) {
      return { ok: false, reason: 'forecast time mismatch' }
    }
    if (!coversGlobalOverlay(meta)) {
      return { ok: false, reason: 'grid coverage is too local for global map overlay' }
    }
  }

  return { ok: true }
}

function validateSeries(values: number[], expectedLength: number, meta: WeatherGridMeta, fieldName: string): boolean {
  if (!Array.isArray(values) || values.length !== expectedLength) return false

  const range = VARIABLE_RANGES[meta.variable]
  let validValueCount = 0
  const distinctValues = new Set<number>()
  for (const value of values) {
    if (value === meta.noData) continue
    if (!Number.isFinite(value)) return false
    if (!range || value < range[0] || value > range[1]) return false
    validValueCount += 1
    distinctValues.add(roundForDistinctCheck(value))
  }

  if (fieldName === 'data') {
    if (meta.dataSource === 'unavailable') return validValueCount === 0
    if (validValueCount <= 0) return false
    if (meta.dataSource === 'forecast-api' && distinctValues.size < 2) return false
    return true
  }
  return values.some((value) => value !== meta.noData && Number.isFinite(value))
}

function isFiniteDate(value: string): boolean {
  return Number.isFinite(Date.parse(value))
}

function roundForDistinctCheck(value: number): number {
  return Math.round(value * 1000) / 1000
}

function coversGlobalOverlay(meta: WeatherGridMeta): boolean {
  return (
    meta.west <= GLOBAL_OVERLAY_BOUNDS.west &&
    meta.east >= GLOBAL_OVERLAY_BOUNDS.east &&
    meta.south <= GLOBAL_OVERLAY_BOUNDS.south &&
    meta.north >= GLOBAL_OVERLAY_BOUNDS.north
  )
}
