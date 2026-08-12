import type {
  GridRequest,
  PointWeather,
  PointWeatherParams,
  TimelineRequest,
  WeatherGrid,
  WeatherProvider,
  WeatherTimeline,
} from '../../types/weather'
import { createForecastTimeline } from './timeline'

export interface PublicDataAdapterConfig {
  id: string
  label: string
  dataFamily: 'forecast-grid' | 'radar' | 'satellite'
  documentationUrl: string
  publicDataRoot?: string
  requiredParser?: 'grib2' | 'netcdf' | 'image-tile'
  supportedVariables?: string[]
}

export class PublicDataAdapterUnavailableError extends Error {
  readonly providerId: string
  readonly documentationUrl: string
  readonly requiredParser?: string

  constructor(config: PublicDataAdapterConfig, detail: string) {
    super(`${config.label} adapter unavailable: ${detail}`)
    this.name = 'PublicDataAdapterUnavailableError'
    this.providerId = config.id
    this.documentationUrl = config.documentationUrl
    this.requiredParser = config.requiredParser
  }
}

export class UnsupportedGridProvider implements WeatherProvider {
  readonly id: string
  protected readonly config: PublicDataAdapterConfig

  constructor(config: PublicDataAdapterConfig) {
    this.id = config.id
    this.config = config
  }

  async getPointWeather(_params: PointWeatherParams): Promise<PointWeather> {
    throw new PublicDataAdapterUnavailableError(this.config, 'point weather is handled by Open-Meteo in this frontend')
  }

  async getGrid(params: GridRequest): Promise<WeatherGrid> {
    if (params.signal?.aborted) throw new PublicDataAdapterUnavailableError(this.config, 'request aborted')

    const variableSupported =
      !this.config.supportedVariables || this.config.supportedVariables.includes(params.variable)
    if (!variableSupported) {
      throw new PublicDataAdapterUnavailableError(this.config, `${params.variable} is outside this adapter capability`)
    }

    throw new PublicDataAdapterUnavailableError(
      this.config,
      this.config.requiredParser
        ? `browser parser for ${this.config.requiredParser} is not bundled; falling back to Open-Meteo/static JSON`
        : 'direct browser ingestion is reserved for the next adapter implementation pass',
    )
  }

  async getTimeline(params: TimelineRequest): Promise<WeatherTimeline> {
    return createForecastTimeline(params.model, params.frameCount, params.start ? new Date(params.start) : new Date())
  }

  getAdapterInfo(): PublicDataAdapterConfig {
    return this.config
  }
}
