import type {
  GridRequest,
  PointWeather,
  PointWeatherParams,
  TimelineRequest,
  WeatherGrid,
  WeatherProvider,
  WeatherTimeline,
} from '../../types/weather'
import { StaticJsonStorage } from '../../storage/StaticJsonStorage'
import { createForecastTimeline } from './timeline'

export class LocalJsonProvider implements WeatherProvider {
  readonly id = 'local-json'
  private readonly storage: StaticJsonStorage

  constructor(storage = new StaticJsonStorage()) {
    this.storage = storage
  }

  async getPointWeather(_params: PointWeatherParams): Promise<PointWeather> {
    throw new Error('Local JSON provider does not contain point weather')
  }

  async getGrid(params: GridRequest): Promise<WeatherGrid> {
    const globalFallback = await this.storage.readGlobalFallback(params)
    if (globalFallback) return globalFallback

    const regionFallback = await this.storage.readRegionFallback(params)
    if (regionFallback) return regionFallback

    throw new Error('Local JSON fallback is unavailable')
  }

  async getTimeline(params: TimelineRequest): Promise<WeatherTimeline> {
    return createForecastTimeline(params.model, params.frameCount, params.start ? new Date(params.start) : new Date())
  }
}
