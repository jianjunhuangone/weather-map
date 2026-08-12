import type {
  GridRequest,
  PointWeather,
  PointWeatherParams,
  ScalarWeatherGrid,
  TimelineRequest,
  WeatherGrid,
  WeatherGridMeta,
  WeatherProvider,
  WeatherTimeline,
  WeatherVariable,
  WindGrid,
  PointWeatherDailyForecast,
  PointWeatherHourlyTrend,
} from '../../types/weather'
import { resolvePointLocationLabel } from './NominatimReverseGeocoder'
import { fetchJson } from './http'
import { createForecastTimeline } from './timeline'
import { FALLBACK_WEATHER_LABEL, describeWeatherCodeZh } from '../weatherLabels'
import { createFallbackDailyForecast, createFallbackHourlyTrend, createForecastDayAliases } from '../pointForecastFallback'

interface OpenMeteoCurrentResponse {
  utc_offset_seconds?: number
  timezone?: string
  timezone_abbreviation?: string
  current?: {
    time?: string
    temperature_2m?: number
    apparent_temperature?: number
    relative_humidity_2m?: number
    precipitation?: number
    precipitation_probability?: number
    rain?: number
    cloud_cover?: number
    pressure_msl?: number
    surface_pressure?: number
    wind_speed_10m?: number
    wind_direction_10m?: number
    weather_code?: number
  }
  hourly?: OpenMeteoForecastResponse['hourly']
  daily?: OpenMeteoDailyBlock
}

interface OpenMeteoForecastResponse {
  latitude?: number
  longitude?: number
  hourly?: {
    time?: string[]
    temperature_2m?: number[]
    precipitation?: number[]
    precipitation_probability?: number[]
    rain?: number[]
    weather_code?: number[]
    cloud_cover?: number[]
    pressure_msl?: number[]
    wind_speed_10m?: number[]
    wind_direction_10m?: number[]
  }
  daily?: OpenMeteoDailyBlock
}

interface OpenMeteoDailyBlock {
  time?: string[]
  weather_code?: number[]
  temperature_2m_max?: number[]
  temperature_2m_min?: number[]
  uv_index_max?: number[]
  sunrise?: string[]
  sunset?: string[]
  precipitation_sum?: number[]
  rain_sum?: number[]
  precipitation_probability_max?: number[]
}

interface OpenMeteoProviderOptions {
  id?: string
  providerName?: string
  modelHint?: string
}

interface PointTimeContext {
  timezone?: string
  timezoneAbbreviation?: string
  utcOffsetSeconds: number
}

const GLOBAL_GRID_SHAPE = { nx: 31, ny: 16 }

export class OpenMeteoProvider implements WeatherProvider {
  readonly id: string
  private readonly providerName: string
  private readonly modelHint?: string

  constructor(options: OpenMeteoProviderOptions = {}) {
    this.id = options.id ?? 'open-meteo'
    this.providerName = options.providerName ?? 'Open-Meteo Forecast'
    this.modelHint = options.modelHint
  }

  async getPointWeather(params: PointWeatherParams): Promise<PointWeather> {
    const url = new URL('https://api.open-meteo.com/v1/forecast')
    url.searchParams.set('latitude', String(params.lat))
    url.searchParams.set('longitude', String(params.lon))
    url.searchParams.set(
      'current',
      'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,precipitation_probability,rain,cloud_cover,pressure_msl,surface_pressure,wind_speed_10m,wind_direction_10m,weather_code',
    )
    url.searchParams.set(
      'daily',
      'weather_code,temperature_2m_max,temperature_2m_min,uv_index_max,sunrise,sunset,precipitation_sum,rain_sum,precipitation_probability_max',
    )
    url.searchParams.set(
      'hourly',
      'temperature_2m,precipitation,precipitation_probability,rain,weather_code',
    )
    url.searchParams.set('wind_speed_unit', 'ms')
    url.searchParams.set('precipitation_unit', 'mm')
    url.searchParams.set('forecast_days', '7')
    url.searchParams.set('timezone', 'auto')
    if (this.modelHint) url.searchParams.set('models', this.modelHint)

    const response = await fetchJson<OpenMeteoCurrentResponse>(url.toString(), {
      signal: params.signal,
      timeoutMs: 7000,
      retries: 1,
    })
    const current = response.current
    if (!current) throw new Error('Open-Meteo point weather response is empty')

    const windDirectionDegrees = current.wind_direction_10m ?? 0

    const timeContext = createTimeContext(response)
    const forecastAt = normalizeOpenMeteoTime(current.time, timeContext.utcOffsetSeconds) ?? new Date().toISOString()
    const weatherCode = current.weather_code ?? response.daily?.weather_code?.[0]
    const dailyForecast = createOpenMeteoDailyForecast(response.daily, current.temperature_2m ?? 0, forecastAt, timeContext)
    const hourlyTrend = createOpenMeteoHourlyTrend(response.hourly, dailyForecast, timeContext)
    const point = {
      regionKey: params.regionKey,
      name: await resolvePointLocationLabel(params),
      lat: params.lat,
      lon: params.lon,
      weatherCode,
      weatherLabel: describeWeatherCodeZh(weatherCode),
      temperature: current.temperature_2m ?? 0,
      temperatureMax: response.daily?.temperature_2m_max?.[0],
      temperatureMin: response.daily?.temperature_2m_min?.[0],
      apparentTemperature: current.apparent_temperature,
      windSpeed: current.wind_speed_10m ?? 0,
      windDirection: formatWindDirection(windDirectionDegrees),
      pressure: current.pressure_msl ?? current.surface_pressure ?? 1013,
      rain: current.rain ?? current.precipitation ?? 0,
      precipitationProbability: current.precipitation_probability,
      clouds: current.cloud_cover ?? 0,
      humidity: current.relative_humidity_2m ?? 0,
      uvIndex: response.daily?.uv_index_max?.[0],
      sunrise: normalizeOpenMeteoTime(response.daily?.sunrise?.[0], timeContext.utcOffsetSeconds),
      sunset: normalizeOpenMeteoTime(response.daily?.sunset?.[0], timeContext.utcOffsetSeconds),
      forecastAt,
      dailyForecast,
      forecastDays: createForecastDayAliases(dailyForecast),
      hourlyTrend,
      timezone: timeContext.timezone,
      timezoneAbbreviation: timeContext.timezoneAbbreviation,
      utcOffsetSeconds: timeContext.utcOffsetSeconds,
      dataSource: 'forecast-api',
      isSynthetic: false,
      observedAt: forecastAt,
    } satisfies PointWeather

    return point
  }

  async getGrid(params: GridRequest): Promise<WeatherGrid> {
    const coverage = createCoverage()
    const points = createGridPoints(coverage)

    const url = new URL('https://api.open-meteo.com/v1/forecast')
    url.searchParams.set('latitude', points.map((point) => trimCoordinate(point.lat)).join(','))
    url.searchParams.set('longitude', points.map((point) => trimCoordinate(point.lon)).join(','))
    url.searchParams.set(
      'hourly',
      'temperature_2m,precipitation,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m',
    )
    url.searchParams.set('wind_speed_unit', 'ms')
    url.searchParams.set('precipitation_unit', 'mm')
    url.searchParams.set('forecast_days', '2')
    url.searchParams.set('timezone', 'UTC')
    url.searchParams.set('cell_selection', 'nearest')
    if (this.modelHint) url.searchParams.set('models', this.modelHint)

    const response = await fetchJson<OpenMeteoForecastResponse | OpenMeteoForecastResponse[]>(url.toString(), {
      signal: params.signal,
      timeoutMs: 10000,
      retries: 1,
    })

    const responses = Array.isArray(response) ? response : [response]
    if (responses.length !== points.length) {
      throw new Error(`Open-Meteo grid response length mismatch: expected ${points.length}, got ${responses.length}`)
    }

    return params.variable === 'wind'
      ? createWindGrid(params, coverage, responses, this.providerName)
      : createScalarGrid(params, coverage, responses, this.providerName)
  }

  async getTimeline(params: TimelineRequest): Promise<WeatherTimeline> {
    return createForecastTimeline(params.model, params.frameCount, params.start ? new Date(params.start) : new Date())
  }
}

function createOpenMeteoDailyForecast(
  daily: OpenMeteoDailyBlock | undefined,
  baseTemperature: number,
  forecastAt: string,
  timeContext: PointTimeContext,
): PointWeatherDailyForecast[] {
  const fallback = () =>
    createFallbackDailyForecast({
      start: forecastAt,
      baseTemperature,
      weatherLabel: FALLBACK_WEATHER_LABEL,
      dataSource: 'synthetic',
      isSynthetic: true,
      timezone: timeContext.timezone,
      timezoneAbbreviation: timeContext.timezoneAbbreviation,
      utcOffsetSeconds: timeContext.utcOffsetSeconds,
    })

  if (!daily?.time?.length) return fallback()

  const forecast: PointWeatherDailyForecast[] = []
  for (let index = 0; index < 7; index += 1) {
    const date = daily.time[index]
    const temperatureMax = daily.temperature_2m_max?.[index]
    const temperatureMin = daily.temperature_2m_min?.[index]
    if (!date || !isFiniteNumber(temperatureMax) || !isFiniteNumber(temperatureMin)) return fallback()

    const weatherCode = readFiniteOptional(daily.weather_code, index)
    const precipitationProbability = readFiniteOptional(daily.precipitation_probability_max, index)
    const precipitationAmount = readFiniteOptional(daily.precipitation_sum, index)
    const rainAmount = readFiniteOptional(daily.rain_sum, index)

    forecast.push({
      date,
      weatherCode,
      weatherLabel: describeWeatherCodeZh(weatherCode),
      temperatureMax,
      temperatureMin,
      precipitationProbability,
      precipitationAmount,
      rainAmount,
      hasRain: hasMeaningfulPrecipitation({
        weatherCode,
        precipitationProbability,
        precipitationAmount,
        rainAmount,
      }),
      timezone: timeContext.timezone,
      timezoneAbbreviation: timeContext.timezoneAbbreviation,
      utcOffsetSeconds: timeContext.utcOffsetSeconds,
      dataSource: 'forecast-api',
      isSynthetic: false,
    })
  }

  return forecast
}

function createOpenMeteoHourlyTrend(
  hourly: OpenMeteoForecastResponse['hourly'] | undefined,
  dailyForecast: PointWeatherDailyForecast[],
  timeContext: PointTimeContext,
): PointWeatherHourlyTrend[] {
  if (!hourly?.time?.length || !hourly.temperature_2m?.length) return createFallbackHourlyTrend(markSyntheticDays(dailyForecast))

  return dailyForecast.flatMap((day) =>
    ([
      ['morning', 8],
      ['noon', 12],
      ['evening', 20],
    ] as const).map(([period, hour]) => {
      const index = findHourlyTrendIndex(hourly.time ?? [], day.date, hour)
      const temperature = readFiniteOptional(hourly.temperature_2m, index)
      if (!isFiniteNumber(temperature)) {
        return createFallbackHourlyTrend(markSyntheticDays([day])).find((sample) => sample.period === period) as PointWeatherHourlyTrend
      }

      const weatherCode = readFiniteOptional(hourly.weather_code, index)
      return {
        time:
          normalizeOpenMeteoTime(hourly.time?.[index], timeContext.utcOffsetSeconds) ??
          `${day.date}T${String(hour).padStart(2, '0')}:00:00${formatOffset(timeContext.utcOffsetSeconds)}`,
        period,
        temperature,
        precipitationProbability: readFiniteOptional(hourly.precipitation_probability, index),
        precipitationAmount: readFiniteOptional(hourly.precipitation, index),
        rainAmount: readFiniteOptional(hourly.rain, index),
        weatherCode,
        weatherLabel: describeWeatherCodeZh(weatherCode),
        timezone: timeContext.timezone,
        timezoneAbbreviation: timeContext.timezoneAbbreviation,
        utcOffsetSeconds: timeContext.utcOffsetSeconds,
        dataSource: 'forecast-api',
        isSynthetic: false,
      }
    }),
  )
}

function markSyntheticDays(days: PointWeatherDailyForecast[]): PointWeatherDailyForecast[] {
  return days.map((day) => ({
    ...day,
    weatherLabel: day.weatherLabel ?? FALLBACK_WEATHER_LABEL,
    dataSource: 'synthetic',
    isSynthetic: true,
  }))
}

interface GridCoverage {
  west: number
  east: number
  south: number
  north: number
  nx: number
  ny: number
}

function createBaseMeta(params: GridRequest, coverage: GridCoverage, unit: string, providerName: string): WeatherGridMeta {
  const now = new Date()
  return {
    schemaVersion: '1.0',
    regionKey: params.regionKey,
    provider: providerName,
    model: params.model,
    variable: params.variable,
    level: params.level,
    run: now.toISOString(),
    forecastTime: params.forecastTime,
    unit,
    nx: coverage.nx,
    ny: coverage.ny,
    west: coverage.west,
    south: coverage.south,
    east: coverage.east,
    north: coverage.north,
    resolution: Math.max(
      (coverage.east - coverage.west) / Math.max(1, coverage.nx - 1),
      (coverage.north - coverage.south) / Math.max(1, coverage.ny - 1),
    ),
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + 45 * 60 * 1000).toISOString(),
    noData: -9999,
    dataSource: 'forecast-api',
    isSynthetic: false,
  }
}

function createScalarGrid(
  params: GridRequest,
  coverage: GridCoverage,
  responses: OpenMeteoForecastResponse[],
  providerName: string,
): ScalarWeatherGrid {
  const variable = atmosphericVariable(params.variable)
  const unitByVariable: Record<WeatherVariable, string> = {
    wind: 'm/s',
    temperature: 'C',
    rain: 'mm',
    clouds: '%',
    pressure: 'hPa',
  }
  const meta = createBaseMeta(params, coverage, unitByVariable[variable], providerName)
  const data = responses.map((response) => {
    const hourly = response.hourly
    if (!hourly?.time?.length) throw new Error('Open-Meteo hourly weather response is empty')
    const interpolation = forecastInterpolation(hourly.time, params.forecastTime)
    return readInterpolatedHourlyValue(scalarSeries(hourly, variable), interpolation, variable)
  })
  return { meta, data }
}

function atmosphericVariable(variable: GridRequest['variable']): WeatherVariable {
  if (variable === 'waves') throw new Error('Open-Meteo atmospheric forecast provider does not serve marine waves')
  return variable
}

function createWindGrid(
  params: GridRequest,
  coverage: GridCoverage,
  responses: OpenMeteoForecastResponse[],
  providerName: string,
): WindGrid {
  const meta = createBaseMeta(params, coverage, 'm/s', providerName)
  const components = responses.map((response) => {
    const hourly = response.hourly
    if (!hourly?.time?.length) throw new Error('Open-Meteo hourly weather response is empty')
    const interpolation = forecastInterpolation(hourly.time, params.forecastTime)
    return readInterpolatedWindComponents(hourly, interpolation)
  })
  return {
    meta,
    u: components.map((component) => component.u),
    v: components.map((component) => component.v),
  }
}

interface ForecastInterpolation {
  beforeIndex: number
  afterIndex: number
  weight: number
}

function forecastInterpolation(times: string[], forecastTime: string): ForecastInterpolation {
  const target = Date.parse(forecastTime)
  const parsed = times.map(parseOpenMeteoGridTime)
  if (!parsed.length) return { beforeIndex: 0, afterIndex: 0, weight: 0 }
  if (!Number.isFinite(target)) return { beforeIndex: 0, afterIndex: 0, weight: 0 }
  if (target <= parsed[0]) return { beforeIndex: 0, afterIndex: 0, weight: 0 }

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

function parseOpenMeteoGridTime(time: string): number {
  if (/[zZ]$/.test(time) || /[+-]\d{2}:?\d{2}$/.test(time)) return Date.parse(time)
  return Date.parse(`${time}Z`)
}

function createCoverage(): GridCoverage {
  return { west: -180, east: 180, south: -85, north: 85, ...GLOBAL_GRID_SHAPE }
}

function createGridPoints(coverage: GridCoverage): Array<{ lat: number; lon: number }> {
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

function interpolate(start: number, end: number, t: number): number {
  return start + (end - start) * t
}

function trimCoordinate(value: number): string {
  return String(Math.round(value * 1000) / 1000)
}

function scalarSeries(hourly: NonNullable<OpenMeteoForecastResponse['hourly']>, variable: WeatherVariable): number[] | undefined {
  if (variable === 'temperature') return hourly.temperature_2m
  if (variable === 'rain') return hourly.precipitation
  if (variable === 'clouds') return hourly.cloud_cover
  if (variable === 'pressure') return hourly.pressure_msl
  return hourly.wind_speed_10m
}

function readInterpolatedHourlyValue(
  values: number[] | undefined,
  interpolation: ForecastInterpolation,
  fieldName: string,
): number {
  const before = readRequiredHourlyValue(values, interpolation.beforeIndex, fieldName)
  const after = readRequiredHourlyValue(values, interpolation.afterIndex, fieldName)
  return interpolate(before, after, interpolation.weight)
}

function readInterpolatedWindComponents(
  hourly: NonNullable<OpenMeteoForecastResponse['hourly']>,
  interpolation: ForecastInterpolation,
): { u: number; v: number } {
  const before = windComponents(
    readRequiredHourlyValue(hourly.wind_speed_10m, interpolation.beforeIndex, 'wind_speed_10m'),
    readRequiredHourlyValue(hourly.wind_direction_10m, interpolation.beforeIndex, 'wind_direction_10m'),
  )
  const after = windComponents(
    readRequiredHourlyValue(hourly.wind_speed_10m, interpolation.afterIndex, 'wind_speed_10m'),
    readRequiredHourlyValue(hourly.wind_direction_10m, interpolation.afterIndex, 'wind_direction_10m'),
  )
  return {
    u: interpolate(before.u, after.u, interpolation.weight),
    v: interpolate(before.v, after.v, interpolation.weight),
  }
}

function readRequiredHourlyValue(values: number[] | undefined, index: number, fieldName: string): number {
  const value = values?.[index]
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`Open-Meteo hourly field ${fieldName} is missing at index ${index}`)
  }
  return value
}

function readFiniteOptional(values: number[] | undefined, index: number): number | undefined {
  const value = values?.[index]
  return isFiniteNumber(value) ? value : undefined
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function findHourlyTrendIndex(times: string[], date: string, preferredHour: number): number {
  const preferredPrefix = `${date}T${String(preferredHour).padStart(2, '0')}:`
  const exact = times.findIndex((time) => time.startsWith(preferredPrefix))
  if (exact >= 0) return exact

  const sameDay = times
    .map((time, index) => ({ time, index }))
    .filter(({ time }) => time.startsWith(`${date}T`))
  if (!sameDay.length) return -1

  return sameDay.reduce((best, current) => {
    const currentHour = Number(current.time.slice(11, 13))
    const bestHour = Number(best.time.slice(11, 13))
    return Math.abs(currentHour - preferredHour) < Math.abs(bestHour - preferredHour) ? current : best
  }).index
}

function hasMeaningfulPrecipitation(values: {
  weatherCode?: number
  precipitationProbability?: number
  precipitationAmount?: number
  rainAmount?: number
}): boolean {
  return Boolean(
    (values.rainAmount ?? 0) > 0.1 ||
      (values.precipitationAmount ?? 0) > 0.1 ||
      (values.precipitationProbability ?? 0) >= 50 ||
      isWetWeatherCode(values.weatherCode),
  )
}

function isWetWeatherCode(code?: number): boolean {
  return code !== undefined && code >= 51 && code <= 99
}

function createTimeContext(response: OpenMeteoCurrentResponse): PointTimeContext {
  return {
    timezone: response.timezone,
    timezoneAbbreviation: response.timezone_abbreviation,
    utcOffsetSeconds: isFiniteNumber(response.utc_offset_seconds) ? response.utc_offset_seconds : 0,
  }
}

function normalizeOpenMeteoTime(value?: string, utcOffsetSeconds = 0): string | undefined {
  if (!value) return undefined
  const withSeconds = value.length === 16 ? `${value}:00` : value
  if (/[zZ]$/.test(withSeconds)) {
    const time = Date.parse(withSeconds)
    return Number.isFinite(time) ? new Date(time).toISOString() : undefined
  }
  if (/[+-]\d{2}:?\d{2}$/.test(withSeconds)) return withSeconds

  const timestamp = `${withSeconds}${formatOffset(utcOffsetSeconds)}`
  return Number.isFinite(Date.parse(timestamp)) ? timestamp : undefined
}

function formatOffset(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds === 0) return 'Z'
  const sign = seconds >= 0 ? '+' : '-'
  const absolute = Math.abs(seconds)
  const hours = Math.floor(absolute / 3600)
  const minutes = Math.floor((absolute % 3600) / 60)
  return `${sign}${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}

function windComponents(speed: number, directionDegrees: number): { u: number; v: number } {
  const radians = (directionDegrees * Math.PI) / 180
  return {
    u: -speed * Math.sin(radians),
    v: -speed * Math.cos(radians),
  }
}

function formatWindDirection(degrees: number): string {
  const labels = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
  return labels[Math.round((((degrees % 360) + 360) % 360) / 45) % labels.length] ?? 'N'
}
