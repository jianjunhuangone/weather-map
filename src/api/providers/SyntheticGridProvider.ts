import type {
  GridRequest,
  PointWeather,
  PointWeatherParams,
  TimelineRequest,
  WeatherGrid,
  WeatherGridMeta,
  WeatherProvider,
  WeatherTimeline,
} from '../../types/weather'
import { createFallbackPointLocationLabel } from '../../region/pointLocationLabel'
import {
  createFallbackDailyForecast,
  createFallbackHourlyTrend,
  createForecastDayAliases,
  estimateUtcOffsetSecondsFromLongitude,
} from '../pointForecastFallback'
import { SYNTHETIC_WEATHER_LABEL } from '../weatherLabels'

const UNITS: Record<string, string> = {
  wind: 'm/s',
  temperature: 'C',
  rain: 'mm/h',
  clouds: '%',
  pressure: 'hPa',
}

interface SyntheticGridProviderOptions {
  bounds?: {
    west: number
    east: number
    south: number
    north: number
  }
  shape?: {
    nx: number
    ny: number
  }
  phaseOffset?: number
}

export class SyntheticGridProvider implements WeatherProvider {
  id: string
  #providerName: string
  #bounds: NonNullable<SyntheticGridProviderOptions['bounds']>
  #shape: NonNullable<SyntheticGridProviderOptions['shape']>
  #phaseOffset: number

  constructor(id: string, providerName: string, options: SyntheticGridProviderOptions = {}) {
    this.id = id
    this.#providerName = providerName
    this.#bounds = options.bounds ?? { west: -180, east: 180, south: -90, north: 90 }
    this.#shape = options.shape ?? { nx: 144, ny: 72 }
    this.#phaseOffset = options.phaseOffset ?? 0
  }

  async getPointWeather(params: PointWeatherParams): Promise<PointWeather> {
    const observedAt = new Date().toISOString()
    const utcOffsetSeconds = estimateUtcOffsetSecondsFromLongitude(params.lon)
    const dailyForecast = createFallbackDailyForecast({
      start: observedAt,
      baseTemperature: 24,
      weatherLabel: SYNTHETIC_WEATHER_LABEL,
      dataSource: 'synthetic',
      isSynthetic: true,
      timezone: 'estimated-from-longitude',
      timezoneAbbreviation: 'estimated',
      utcOffsetSeconds,
    })

    return {
      regionKey: params.regionKey,
      name: createFallbackPointLocationLabel(params.lat, params.lon),
      lat: params.lat,
      lon: params.lon,
      temperature: 24,
      windSpeed: 5.2,
      windDirection: 'NW',
      pressure: 1006,
      rain: 0.6,
      clouds: 62,
      humidity: 68,
      weatherLabel: SYNTHETIC_WEATHER_LABEL,
      temperatureMax: 27,
      temperatureMin: 21,
      forecastAt: observedAt,
      dailyForecast,
      forecastDays: createForecastDayAliases(dailyForecast),
      hourlyTrend: createFallbackHourlyTrend(dailyForecast),
      timezone: 'estimated-from-longitude',
      timezoneAbbreviation: 'estimated',
      utcOffsetSeconds,
      dataSource: 'synthetic',
      isSynthetic: true,
      observedAt,
    }
  }

  async getGrid(params: GridRequest): Promise<WeatherGrid> {
    if (params.signal?.aborted) throw new Error(`${this.#providerName} demo grid request aborted`)
    if (params.variable === 'waves') {
      throw new Error(`${this.#providerName} cannot synthesize marine wave_height data`)
    }

    const { nx, ny } = this.#shape
    const createdAt = new Date()
    const expiresAt = new Date(createdAt)
    expiresAt.setHours(createdAt.getHours() + 6)

    const meta: WeatherGridMeta = {
      schemaVersion: '1.0',
      regionKey: params.regionKey,
      provider: this.#providerName,
      model: params.model,
      variable: params.variable,
      level: params.level,
      run: createdAt.toISOString(),
      forecastTime: params.forecastTime,
      unit: UNITS[params.variable] ?? '',
      nx,
      ny,
      west: this.#bounds.west,
      east: this.#bounds.east,
      south: this.#bounds.south,
      north: this.#bounds.north,
      resolution: Math.max(
        (this.#bounds.east - this.#bounds.west) / Math.max(1, nx - 1),
        (this.#bounds.north - this.#bounds.south) / Math.max(1, ny - 1),
      ),
      createdAt: createdAt.toISOString(),
      expiresAt: expiresAt.toISOString(),
      noData: -9999,
      dataSource: 'synthetic',
      isSynthetic: true,
    }

    const phase = new Date(params.forecastTime).getUTCHours() / 24 + this.#phaseOffset
    if (params.variable === 'wind') {
      const u: number[] = []
      const v: number[] = []
      for (let y = 0; y < ny; y += 1) {
        for (let x = 0; x < nx; x += 1) {
          const px = x / (nx - 1)
          const py = y / (ny - 1)
          u.push(round(Math.sin(py * Math.PI * 2 + phase * Math.PI * 2) * 8 + Math.cos(px * 5) * 2))
          v.push(round(Math.cos(px * Math.PI * 2 - phase * Math.PI * 2) * 6 + Math.sin(py * 4) * 2))
        }
      }
      return { meta, u, v }
    }

    const data: number[] = []
    for (let y = 0; y < ny; y += 1) {
      for (let x = 0; x < nx; x += 1) {
        const px = x / (nx - 1)
        const py = y / (ny - 1)
        const wave = Math.sin((px * 2.4 + phase) * Math.PI * 2) + Math.cos((py * 2.1 - phase) * Math.PI * 2)
        data.push(round(valueFor(params.variable, wave, px, py)))
      }
    }

    return { meta, data }
  }

  async getTimeline(params: TimelineRequest): Promise<WeatherTimeline> {
    const start = params.start ? new Date(params.start) : new Date()
    const frameCount = params.frameCount ?? 32
    return {
      model: params.model,
      frames: Array.from({ length: frameCount }, (_, index) => {
        const frame = new Date(start)
        frame.setUTCMinutes(0, 0, 0)
        frame.setUTCHours(frame.getUTCHours() + index * 3)
        return frame.toISOString()
      }),
    }
  }
}

function valueFor(variable: GridRequest['variable'], wave: number, px: number, py: number): number {
  if (variable === 'temperature') return 8 + (1 - py) * 24 + wave * 5
  if (variable === 'rain') return Math.max(0, wave * 4 + Math.sin(px * 14) * 2)
  if (variable === 'clouds') return Math.max(0, Math.min(100, 52 + wave * 24 + py * 18))
  if (variable === 'pressure') return 1008 + wave * 10 + (px - 0.5) * 8
  return 0
}

function round(value: number): number {
  return Math.round(value * 100) / 100
}
