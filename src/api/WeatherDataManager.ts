import type {
  ForecastModel,
  GridRequest,
  PointWeather,
  PointWeatherParams,
  RasterOverlayMeta,
  RasterOverlayRequest,
  Region,
  TimelineRequest,
  WeatherGrid,
  WeatherProvider,
  WeatherTimeline,
} from '../types/weather'
import { createDataKey } from '../utils/dataKey'
import { RegionRepository } from '../region/RegionRepository'
import { createFallbackPointLocationLabel } from '../region/pointLocationLabel'
import { MemoryCache } from '../storage/MemoryCache'
import { OPFSStorage } from '../storage/OPFSStorage'
import { StaticJsonStorage } from '../storage/StaticJsonStorage'
import { validateWeatherGrid, isFreshWeatherGrid } from './gridValidation'
import { CmaProvider } from './providers/CmaProvider'
import { EcmwfProvider } from './providers/EcmwfProvider'
import { LocalJsonProvider } from './providers/LocalJsonProvider'
import { NasaGibsProvider } from './providers/NasaGibsProvider'
import { NoaaProvider } from './providers/NoaaProvider'
import { OpenMeteoMarineProvider } from './providers/OpenMeteoMarineProvider'
import { OpenMeteoProvider } from './providers/OpenMeteoProvider'
import { RainViewerProvider } from './providers/RainViewerProvider'
import { SyntheticGridProvider } from './providers/SyntheticGridProvider'
import { createForecastTimeline } from './providers/timeline'
import {
  createFallbackDailyForecast,
  createFallbackHourlyTrend,
  createForecastDayAliases,
  estimateUtcOffsetSecondsFromLongitude,
} from './pointForecastFallback'
import { FALLBACK_WEATHER_LABEL } from './weatherLabels'

const MODEL_PROVIDER_IDS: Record<ForecastModel, string> = {
  gfs: 'noaa',
  ecmwf: 'ecmwf',
  cma: 'cma',
}

const refreshesInFlight = new Set<string>()

export class WeatherDataManager {
  private static readonly memory = new MemoryCache<WeatherGrid>()
  private static readonly opfs = new OPFSStorage()
  private static readonly staticStorage = new StaticJsonStorage()
  private static readonly openMeteo = new OpenMeteoProvider()
  private static readonly openMeteoMarine = new OpenMeteoMarineProvider()
  private static readonly rainViewer = new RainViewerProvider()
  private static readonly nasaGibs = new NasaGibsProvider()
  private static readonly providers = createProviders(WeatherDataManager.rainViewer, WeatherDataManager.nasaGibs)
  private static readonly localJson = new LocalJsonProvider(WeatherDataManager.staticStorage)
  private static readonly emergencyGrid = new SyntheticGridProvider('emergency-global', 'Emergency Global Demo Grid')
  private static latestTemperatureGrid: WeatherGrid | null = null

  static async getWeatherData(request: GridRequest): Promise<WeatherGrid> {
    const key = createDataKey(request)
    const memoryData = WeatherDataManager.memory.get(key)
    if (isUsableGrid(memoryData, request)) {
      WeatherDataManager.rememberTemperatureGrid(memoryData)
      if (!isFreshWeatherGrid(memoryData)) WeatherDataManager.refreshInBackground(request, key)
      return memoryData
    }

    if (memoryData) WeatherDataManager.memory.delete(key)

    const opfsData = await WeatherDataManager.opfs.read(key)
    if (isUsableGrid(opfsData, request)) {
      WeatherDataManager.memory.set(key, opfsData)
      WeatherDataManager.rememberTemperatureGrid(opfsData)
      if (!isFreshWeatherGrid(opfsData)) WeatherDataManager.refreshInBackground(request, key)
      return opfsData
    }

    return WeatherDataManager.fetchPublicThenFallback(request, key)
  }

  static async getPointWeather(params: PointWeatherParams): Promise<PointWeather> {
    try {
      return await WeatherDataManager.openMeteo.getPointWeather(params)
    } catch {
      const region = await RegionRepository.findByKey(params.regionKey)
      return WeatherDataManager.getFallbackPointWeather(
        region ?? {
          regionKey: params.regionKey,
          name: createFallbackPointLocationLabel(params.lat, params.lon),
          country: '',
          bbox: [params.lon - 1, params.lat - 1, params.lon + 1, params.lat + 1],
          lat: params.lat,
          lon: params.lon,
        },
        params.lat,
        params.lon,
      )
    }
  }

  static async getTimeline(params: TimelineRequest): Promise<WeatherTimeline> {
    const providerId = MODEL_PROVIDER_IDS[params.model]
    const provider = WeatherDataManager.providers.get(providerId)
    if (!provider) return createForecastTimeline(params.model, params.frameCount, params.start ? new Date(params.start) : new Date())

    try {
      return await provider.getTimeline(params)
    } catch {
      return createForecastTimeline(params.model, params.frameCount, params.start ? new Date(params.start) : new Date())
    }
  }

  static async getRasterOverlay(request: RasterOverlayRequest): Promise<RasterOverlayMeta> {
    if (request.id === 'radar') return WeatherDataManager.rainViewer.getRasterOverlay(request)
    return WeatherDataManager.nasaGibs.getRasterOverlay(request)
  }

  static getFallbackPointWeather(region: Region, lat: number, lon: number): PointWeather {
    const seed = Math.abs(Math.sin((lat + lon) * Math.PI)) * 10
    const sampledTemperature = WeatherDataManager.sampleLatestTemperatureGrid(lat, lon)
    const observedAt = sampledTemperature?.forecastTime ?? new Date().toISOString()
    const temperature = sampledTemperature?.value ?? round(21 + seed)
    const utcOffsetSeconds = estimateUtcOffsetSecondsFromLongitude(lon)
    const dailyForecast = createFallbackDailyForecast({
      start: observedAt,
      baseTemperature: temperature,
      weatherLabel: FALLBACK_WEATHER_LABEL,
      dataSource: 'synthetic',
      isSynthetic: true,
      timezone: 'estimated-from-longitude',
      timezoneAbbreviation: 'estimated',
      utcOffsetSeconds,
    })
    return {
      regionKey: region.regionKey,
      name: createFallbackPointLocationLabel(lat, lon, region),
      lat,
      lon,
      temperature,
      temperatureMax: round(temperature + 2.5),
      temperatureMin: round(temperature - 3),
      windSpeed: round(2.5 + seed / 3),
      windDirection: lon > region.lon ? 'E' : 'W',
      pressure: Math.round(1008 + seed),
      rain: round(seed / 12),
      clouds: Math.round(35 + seed * 4),
      humidity: Math.round(55 + seed * 3),
      weatherLabel: FALLBACK_WEATHER_LABEL,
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

  static resetForTests(): void {
    WeatherDataManager.memory.clear()
    WeatherDataManager.latestTemperatureGrid = null
    refreshesInFlight.clear()
  }

  private static async fetchPublicThenFallback(request: GridRequest, key: string): Promise<WeatherGrid> {
    try {
      const grid = await WeatherDataManager.fetchFromPublicProviders(request)
      await WeatherDataManager.persist(key, grid)
      return grid
    } catch {
      try {
        const fallback = await WeatherDataManager.localJson.getGrid(request)
        WeatherDataManager.memory.set(key, fallback)
        WeatherDataManager.rememberTemperatureGrid(fallback)
        return fallback
      } catch {
        if (isMarineWavesRequest(request)) {
          const unavailable = createUnavailableWavesGrid(request)
          WeatherDataManager.memory.set(key, unavailable)
          return unavailable
        }
        const emergency = await WeatherDataManager.emergencyGrid.getGrid(request)
        WeatherDataManager.memory.set(key, emergency)
        WeatherDataManager.rememberTemperatureGrid(emergency)
        return emergency
      }
    }
  }

  private static async fetchFromPublicProviders(request: GridRequest): Promise<WeatherGrid> {
    if (isMarineWavesRequest(request)) {
      return WeatherDataManager.openMeteoMarine.getGrid(request)
    }

    const providerId = MODEL_PROVIDER_IDS[request.model]
    const providers = [WeatherDataManager.providers.get(providerId), WeatherDataManager.openMeteo].filter(
      (provider): provider is WeatherProvider => Boolean(provider),
    )

    let lastError: unknown
    for (const provider of providers) {
      try {
        const grid = await provider.getGrid(request)
        const validation = validateWeatherGrid(grid, request)
        if (validation.ok) return grid
        lastError = new Error(validation.reason ?? 'Invalid provider grid')
      } catch (error) {
        lastError = error
      }
    }

    throw lastError instanceof Error ? lastError : new Error('Public weather providers unavailable')
  }

  private static refreshInBackground(request: GridRequest, key: string): void {
    if (refreshesInFlight.has(key)) return
    refreshesInFlight.add(key)

    void WeatherDataManager.fetchFromPublicProviders(request)
      .then((grid) => WeatherDataManager.persist(key, grid))
      .catch(() => undefined)
      .finally(() => {
        refreshesInFlight.delete(key)
      })
  }

  private static async persist(key: string, grid: WeatherGrid): Promise<void> {
    WeatherDataManager.memory.set(key, grid)
    WeatherDataManager.rememberTemperatureGrid(grid)
    try {
      await WeatherDataManager.opfs.write(key, grid)
    } catch {
      // OPFS is an optimization. Rendering must continue when browser storage is unavailable or quota-limited.
    }
  }

  private static rememberTemperatureGrid(grid: WeatherGrid): void {
    if (grid.meta.variable === 'temperature' && 'data' in grid && validateWeatherGrid(grid).ok) {
      WeatherDataManager.latestTemperatureGrid = grid
    }
  }

  private static sampleLatestTemperatureGrid(lat: number, lon: number): { value: number; forecastTime: string } | null {
    const grid = WeatherDataManager.latestTemperatureGrid
    if (!grid || !('data' in grid)) return null
    const { meta } = grid
    if (!isPointTemperatureFallbackGrid(grid)) return null
    if (lon < meta.west || lon > meta.east || lat < meta.south || lat > meta.north) return null
    const x = ((lon - meta.west) / (meta.east - meta.west)) * (meta.nx - 1)
    const y = ((meta.north - lat) / (meta.north - meta.south)) * (meta.ny - 1)
    const value = bilinearScalar(grid.data, meta.nx, meta.ny, x, y, meta.noData)
    return Number.isFinite(value) && value !== meta.noData ? { value: round(value), forecastTime: meta.forecastTime } : null
  }
}

function bilinearScalar(data: ArrayLike<number>, nx: number, ny: number, x: number, y: number, noData: number): number {
  const x0 = clamp(Math.floor(x), 0, nx - 1)
  const y0 = clamp(Math.floor(y), 0, ny - 1)
  const x1 = clamp(x0 + 1, 0, nx - 1)
  const y1 = clamp(y0 + 1, 0, ny - 1)
  const tx = x - x0
  const ty = y - y0
  const top = interpolateValid(data[y0 * nx + x0], data[y0 * nx + x1], tx, noData)
  const bottom = interpolateValid(data[y1 * nx + x0], data[y1 * nx + x1], tx, noData)
  return interpolateValid(top, bottom, ty, noData)
}

function interpolateValid(a: number | undefined, b: number | undefined, t: number, noData: number): number {
  const aValid = Number.isFinite(a) && a !== noData
  const bValid = Number.isFinite(b) && b !== noData
  if (!aValid && !bValid) return noData
  if (!aValid) return b as number
  if (!bValid) return a as number
  return (a as number) * (1 - t) + (b as number) * t
}

function isPointTemperatureFallbackGrid(grid: WeatherGrid): boolean {
  const { meta } = grid
  if (meta.variable !== 'temperature' || meta.isSynthetic || meta.dataSource === 'synthetic' || meta.dataSource === 'unavailable') {
    return false
  }

  const lonStep = (meta.east - meta.west) / Math.max(1, meta.nx - 1)
  const latStep = (meta.north - meta.south) / Math.max(1, meta.ny - 1)
  const maxStepDegrees = Math.max(lonStep, latStep)
  return Number.isFinite(maxStepDegrees) && maxStepDegrees <= 5
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function createProviders(rainViewer: RainViewerProvider, nasaGibs: NasaGibsProvider): Map<string, WeatherProvider> {
  const providers: WeatherProvider[] = [
    new NoaaProvider(),
    new EcmwfProvider(),
    new CmaProvider(),
    rainViewer,
    nasaGibs,
  ]

  return new Map(providers.map((provider) => [provider.id, provider]))
}

function isUsableGrid(grid: WeatherGrid | null, request: GridRequest): grid is WeatherGrid {
  return Boolean(grid && validateWeatherGrid(grid, request).ok)
}

function isMarineWavesRequest(request: GridRequest): request is Omit<GridRequest, 'variable'> & { variable: 'waves' } {
  return request.variable === ('waves' as GridRequest['variable'])
}

function createUnavailableWavesGrid(request: Omit<GridRequest, 'variable'> & { variable: 'waves' }): WeatherGrid {
  const now = new Date()
  const nx = 16
  const ny = 9
  const noData = -9999
  return {
    meta: {
      schemaVersion: '1.0',
      regionKey: request.regionKey,
      provider: 'Open-Meteo Marine Wave Forecast unavailable',
      model: request.model,
      variable: request.variable,
      level: request.level,
      run: now.toISOString(),
      forecastTime: request.forecastTime,
      unit: 'm',
      nx,
      ny,
      west: -180,
      east: 180,
      south: -85,
      north: 85,
      resolution: Math.max(360 / Math.max(1, nx - 1), 170 / Math.max(1, ny - 1)),
      createdAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + 10 * 60 * 1000).toISOString(),
      noData,
      dataSource: 'unavailable',
      isSynthetic: false,
    },
    data: Array<number>(nx * ny).fill(noData),
  }
}

function round(value: number): number {
  return Math.round(value * 10) / 10
}
