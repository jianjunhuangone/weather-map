import { fetchJson } from './http'
import { createForecastTimeline } from './timeline'
import type {
  GridRequest,
  PointWeather,
  PointWeatherParams,
  ScalarWeatherGrid,
  TimelineRequest,
  WeatherGridMeta,
  WeatherTimeline,
} from '../../types/weather'

export interface MarinePointRequest {
  lat: number
  lon: number
  forecastHours?: number
  signal?: AbortSignal
}

export interface MarineWaveHourlySample {
  time: string
  waveHeight: number
  unit: 'm'
  waveDirection?: number
  wavePeriod?: number
  dataSource: 'forecast-api'
  isSynthetic: false
}

export interface MarineWavePointForecast {
  provider: 'Open-Meteo Marine API'
  lat: number
  lon: number
  timezone?: string
  timezoneAbbreviation?: string
  utcOffsetSeconds?: number
  hourly: MarineWaveHourlySample[]
  attribution: string
  documentationUrl: string
  dataSource: 'forecast-api'
  isSynthetic: false
}

interface OpenMeteoMarineResponse {
  latitude?: number
  longitude?: number
  utc_offset_seconds?: number
  timezone?: string
  timezone_abbreviation?: string
  hourly?: {
    time?: string[]
    wave_height?: number[]
    wave_direction?: number[]
    wave_period?: number[]
  }
}

const MARINE_API_URL = 'https://marine-api.open-meteo.com/v1/marine'
const MARINE_HOURLY_FIELDS = 'wave_height,wave_direction,wave_period'
const OPEN_METEO_MARINE_DOCS = 'https://open-meteo.com/en/docs/marine-weather-api'
export const GLOBAL_MARINE_GRID_SHAPE = { nx: 16, ny: 9 }
const GLOBAL_MARINE_BOUNDS = { west: -180, east: 180, south: -85, north: 85 }
export const MARINE_NO_DATA = -9999

export type OpenMeteoMarineGridRequest = Omit<GridRequest, 'variable'> & { variable: 'waves' }

export class OpenMeteoMarineProvider {
  readonly id = 'open-meteo-marine'

  async getPointWeather(_params: PointWeatherParams): Promise<PointWeather> {
    throw new Error('Open-Meteo Marine provider does not contain atmospheric point weather')
  }

  async getWavePointForecast(params: MarinePointRequest): Promise<MarineWavePointForecast> {
    if (isLikelyLand(params.lat, params.lon)) {
      throw new Error('Open-Meteo Marine wave forecast is unavailable for likely land coordinates')
    }
    const response = await fetchJson<OpenMeteoMarineResponse>(buildMarineForecastUrl(params), {
      signal: params.signal,
      timeoutMs: 7000,
      retries: 1,
    })
    return normalizeMarineWaveForecast(response)
  }

  async getGrid(params: OpenMeteoMarineGridRequest): Promise<ScalarWeatherGrid> {
    const coverage = createMarineCoverage()
    const points = createMarineGridPoints(coverage)
    const response = await fetchJson<OpenMeteoMarineResponse | OpenMeteoMarineResponse[]>(buildMarineGridForecastUrl(params, points), {
      signal: params.signal,
      timeoutMs: 12000,
      retries: 1,
    })
    return normalizeMarineWaveGrid(params, coverage, Array.isArray(response) ? response : [response])
  }

  async getTimeline(params: TimelineRequest): Promise<WeatherTimeline> {
    return createForecastTimeline(params.model, params.frameCount, params.start ? new Date(params.start) : new Date())
  }
}

export function buildMarineForecastUrl(params: MarinePointRequest): string {
  const url = new URL(MARINE_API_URL)
  url.searchParams.set('latitude', String(params.lat))
  url.searchParams.set('longitude', String(params.lon))
  url.searchParams.set('hourly', MARINE_HOURLY_FIELDS)
  url.searchParams.set('forecast_hours', String(params.forecastHours ?? 24))
  url.searchParams.set('timezone', 'auto')
  url.searchParams.set('cell_selection', 'sea')
  return url.toString()
}

export function buildMarineGridForecastUrl(
  _params: OpenMeteoMarineGridRequest,
  points = createMarineGridPoints(createMarineCoverage()),
): string {
  const url = new URL(MARINE_API_URL)
  url.searchParams.set('latitude', points.map((point) => trimCoordinate(point.lat)).join(','))
  url.searchParams.set('longitude', points.map((point) => trimCoordinate(point.lon)).join(','))
  url.searchParams.set('hourly', MARINE_HOURLY_FIELDS)
  url.searchParams.set('forecast_days', '2')
  url.searchParams.set('timezone', 'UTC')
  url.searchParams.set('cell_selection', 'sea')
  return url.toString()
}

export function normalizeMarineWaveForecast(response: OpenMeteoMarineResponse): MarineWavePointForecast {
  const hourly = response.hourly
  if (!hourly?.time?.length || !hourly.wave_height?.length) {
    throw new Error('Open-Meteo Marine response missing wave_height hourly data')
  }

  const samples = hourly.time.map((time, index) => {
    const waveHeight = hourly.wave_height?.[index]
    if (!Number.isFinite(waveHeight)) throw new Error(`Open-Meteo Marine wave_height missing at index ${index}`)
    return {
      time: normalizeMarineTime(time, response.utc_offset_seconds ?? 0),
      waveHeight: waveHeight as number,
      unit: 'm',
      waveDirection: finiteOptional(hourly.wave_direction?.[index]),
      wavePeriod: finiteOptional(hourly.wave_period?.[index]),
      dataSource: 'forecast-api',
      isSynthetic: false,
    } satisfies MarineWaveHourlySample
  })

  return {
    provider: 'Open-Meteo Marine API',
    lat: response.latitude ?? 0,
    lon: response.longitude ?? 0,
    timezone: response.timezone,
    timezoneAbbreviation: response.timezone_abbreviation,
    utcOffsetSeconds: response.utc_offset_seconds,
    hourly: samples,
    attribution: 'Marine forecasts by Open-Meteo',
    documentationUrl: OPEN_METEO_MARINE_DOCS,
    dataSource: 'forecast-api',
    isSynthetic: false,
  }
}

export function normalizeMarineWaveGrid(
  params: OpenMeteoMarineGridRequest,
  coverage: MarineGridCoverage,
  responses: OpenMeteoMarineResponse[],
): ScalarWeatherGrid {
  const expectedLength = coverage.nx * coverage.ny
  if (responses.length !== expectedLength) {
    throw new Error(`Open-Meteo Marine grid response length mismatch: expected ${expectedLength}, got ${responses.length}`)
  }

  const points = createMarineGridPoints(coverage)
  const data = responses.map((response, index) => {
    const point = points[index]
    if (!point || isLikelyLand(point.lat, point.lon)) return MARINE_NO_DATA
    const hourly = response.hourly
    if (!hourly?.time?.length) return MARINE_NO_DATA
    const interpolation = forecastInterpolation(hourly.time, params.forecastTime)
    return readInterpolatedWaveHeight(hourly.wave_height, interpolation)
  })

  if (!data.some((value) => value !== MARINE_NO_DATA)) {
    throw new Error('Open-Meteo Marine grid contains no valid sea wave_height values')
  }

  const now = new Date()
  const meta: WeatherGridMeta = {
    schemaVersion: '1.0',
    regionKey: params.regionKey,
    provider: 'Open-Meteo Marine Wave Forecast',
    model: params.model,
    variable: 'waves' as WeatherGridMeta['variable'],
    level: params.level,
    run: now.toISOString(),
    forecastTime: params.forecastTime,
    unit: 'm',
    nx: coverage.nx,
    ny: coverage.ny,
    west: coverage.west,
    east: coverage.east,
    south: coverage.south,
    north: coverage.north,
    resolution: Math.max(
      (coverage.east - coverage.west) / Math.max(1, coverage.nx - 1),
      (coverage.north - coverage.south) / Math.max(1, coverage.ny - 1),
    ),
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + 45 * 60 * 1000).toISOString(),
    noData: MARINE_NO_DATA,
    dataSource: 'forecast-api',
    isSynthetic: false,
  }

  return { meta, data }
}

interface MarineGridCoverage {
  west: number
  east: number
  south: number
  north: number
  nx: number
  ny: number
}

function createMarineCoverage(): MarineGridCoverage {
  return { ...GLOBAL_MARINE_BOUNDS, ...GLOBAL_MARINE_GRID_SHAPE }
}

function createMarineGridPoints(coverage: MarineGridCoverage): Array<{ lat: number; lon: number }> {
  const points: Array<{ lat: number; lon: number }> = []
  for (let y = 0; y < coverage.ny; y += 1) {
    const lat = interpolate(coverage.north, coverage.south, y / Math.max(1, coverage.ny - 1))
    for (let x = 0; x < coverage.nx; x += 1) {
      const lon = interpolate(coverage.west, coverage.east, x / Math.max(1, coverage.nx - 1))
      points.push({ lat, lon })
    }
  }
  return points
}

interface LandMaskBox {
  west: number
  east: number
  south: number
  north: number
}

const LAND_MASK_BOXES: LandMaskBox[] = [
  { west: -168, east: -130, south: 52, north: 72 },
  { west: -130, east: -52, south: 24, north: 72 },
  { west: -118, east: -77, south: 7, north: 25 },
  { west: -82, east: -34, south: -56, north: 13 },
  { west: -18, east: 52, south: -35, north: 37 },
  { west: -10, east: 60, south: 36, north: 72 },
  { west: 45, east: 100, south: 5, north: 55 },
  { west: 100, east: 124, south: 18, north: 54 },
  { west: 120, east: 180, south: 50, north: 75 },
  { west: 129, east: 146, south: 30, north: 46 },
  { west: 95, east: 110, south: -10, north: 25 },
  { west: 112, east: 154, south: -44, north: -10 },
  { west: -74, east: -12, south: 59, north: 84 },
  { west: -180, east: 180, south: -90, north: -60 },
]

export function isLikelyLand(lat: number, lon: number): boolean {
  return LAND_MASK_BOXES.some((box) => lon >= box.west && lon <= box.east && lat >= box.south && lat <= box.north)
}

interface ForecastInterpolation {
  beforeIndex: number
  afterIndex: number
  weight: number
}

function forecastInterpolation(times: string[], forecastTime: string): ForecastInterpolation {
  const target = Date.parse(forecastTime)
  const parsed = times.map(parseMarineGridTime)
  if (!parsed.length || !Number.isFinite(target) || target <= parsed[0]) return { beforeIndex: 0, afterIndex: 0, weight: 0 }

  for (let index = 0; index < parsed.length - 1; index += 1) {
    const before = parsed[index]
    const after = parsed[index + 1]
    if (target >= before && target <= after) {
      const span = after - before
      return {
        beforeIndex: index,
        afterIndex: index + 1,
        weight: span > 0 ? (target - before) / span : 0,
      }
    }
  }

  const lastIndex = parsed.length - 1
  return { beforeIndex: lastIndex, afterIndex: lastIndex, weight: 0 }
}

function parseMarineGridTime(time: string): number {
  if (/[zZ]$/.test(time) || /[+-]\d{2}:?\d{2}$/.test(time)) return Date.parse(time)
  return Date.parse(`${time}Z`)
}

function readInterpolatedWaveHeight(values: number[] | undefined, interpolation: ForecastInterpolation): number {
  const before = readOptionalWaveHeight(values, interpolation.beforeIndex)
  const after = readOptionalWaveHeight(values, interpolation.afterIndex)
  if (before === MARINE_NO_DATA || after === MARINE_NO_DATA) return before === MARINE_NO_DATA ? after : before
  return interpolate(before, after, interpolation.weight)
}

function readOptionalWaveHeight(values: number[] | undefined, index: number): number {
  const value = values?.[index]
  return Number.isFinite(value) ? (value as number) : MARINE_NO_DATA
}

function interpolate(start: number, end: number, t: number): number {
  return start + (end - start) * t
}

function trimCoordinate(value: number): string {
  return String(Math.round(value * 1000) / 1000)
}

function finiteOptional(value: number | undefined): number | undefined {
  return Number.isFinite(value) ? value : undefined
}

function normalizeMarineTime(value: string, utcOffsetSeconds: number): string {
  const withSeconds = value.length === 16 ? `${value}:00` : value
  if (/[zZ]$/.test(withSeconds) || /[+-]\d{2}:?\d{2}$/.test(withSeconds)) return withSeconds
  return `${withSeconds}${formatOffset(utcOffsetSeconds)}`
}

function formatOffset(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds === 0) return 'Z'
  const sign = seconds >= 0 ? '+' : '-'
  const absolute = Math.abs(seconds)
  const hours = Math.floor(absolute / 3600)
  const minutes = Math.floor((absolute % 3600) / 60)
  return `${sign}${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}
