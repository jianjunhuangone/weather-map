export const WEATHER_VARIABLES = ['wind', 'temperature', 'rain', 'clouds', 'pressure'] as const

export const MARINE_GRID_WEATHER_VARIABLES = ['waves'] as const

export const GRID_WEATHER_VARIABLES = [...WEATHER_VARIABLES, ...MARINE_GRID_WEATHER_VARIABLES] as const

export const RASTER_WEATHER_LAYER_IDS = ['radar', 'satellite'] as const

export const DISABLED_RASTER_WEATHER_LAYER_IDS = [] as const

export const VECTOR_WEATHER_LAYER_IDS = ['hurricane'] as const

export type WeatherVariable = (typeof WEATHER_VARIABLES)[number]

export type MarineGridWeatherVariable = (typeof MARINE_GRID_WEATHER_VARIABLES)[number]

export type GridWeatherVariable = WeatherVariable | MarineGridWeatherVariable

export type RasterWeatherLayerId = (typeof RASTER_WEATHER_LAYER_IDS)[number]

export type DisabledRasterWeatherLayerId = (typeof DISABLED_RASTER_WEATHER_LAYER_IDS)[number]

export type RasterOverlayId = RasterWeatherLayerId | DisabledRasterWeatherLayerId

export type VectorWeatherLayerId = (typeof VECTOR_WEATHER_LAYER_IDS)[number]

export type WeatherLayerId = GridWeatherVariable | RasterWeatherLayerId

export type LegacyWeatherLayerId = WeatherLayerId | DisabledRasterWeatherLayerId

export type PlannedWeatherLayerId = WeatherLayerId | MarineGridWeatherVariable | VectorWeatherLayerId

export type WeatherLayerKind = 'grid' | 'raster' | 'vector'

export type ExtendedGridWeatherVariable = GridWeatherVariable | MarineGridWeatherVariable

export function isGridWeatherVariable(layer: unknown): layer is GridWeatherVariable {
  return typeof layer === 'string' && (GRID_WEATHER_VARIABLES as readonly string[]).includes(layer)
}

export function isMarineGridWeatherVariable(layer: PlannedWeatherLayerId): layer is MarineGridWeatherVariable {
  return (MARINE_GRID_WEATHER_VARIABLES as readonly string[]).includes(layer)
}

export function isExtendedGridWeatherVariable(layer: PlannedWeatherLayerId): layer is ExtendedGridWeatherVariable {
  return isGridWeatherVariable(layer) || isMarineGridWeatherVariable(layer)
}

export function isRasterWeatherLayerId(layer: unknown): layer is RasterWeatherLayerId {
  return typeof layer === 'string' && (RASTER_WEATHER_LAYER_IDS as readonly string[]).includes(layer)
}

export function isDisabledRasterWeatherLayerId(layer: unknown): layer is DisabledRasterWeatherLayerId {
  return typeof layer === 'string' && (DISABLED_RASTER_WEATHER_LAYER_IDS as readonly string[]).includes(layer)
}

export function isWeatherLayerId(layer: unknown): layer is WeatherLayerId {
  return isGridWeatherVariable(layer) || isRasterWeatherLayerId(layer)
}

export function normalizeWeatherLayerId(layer: unknown, fallback: WeatherLayerId = 'radar'): WeatherLayerId {
  if (isDisabledRasterWeatherLayerId(layer)) {
    return fallback
  }

  return isWeatherLayerId(layer) ? layer : fallback
}

export function isVectorWeatherLayerId(layer: PlannedWeatherLayerId): layer is VectorWeatherLayerId {
  return (VECTOR_WEATHER_LAYER_IDS as readonly string[]).includes(layer)
}

export type ForecastModel = 'gfs' | 'ecmwf' | 'cma'

export type WeatherLevel = 'surface' | '850' | '500'

export const PERFORMANCE_LEVELS = ['auto', 'low', 'medium', 'high', 'ultra'] as const

export type PerformanceLevel = (typeof PERFORMANCE_LEVELS)[number]

export type WeatherDataSource =
  | 'forecast-api'
  | 'raster-api'
  | 'fallback'
  | 'static-fallback'
  | 'runtime-cache'
  | 'synthetic'
  | 'unavailable'

export type PointWeatherTrendPeriod = 'morning' | 'noon' | 'evening'

export interface Region {
  regionKey: string
  name: string
  country: string
  province?: string
  bbox: [number, number, number, number]
  lat: number
  lon: number
}

export interface WeatherRequest {
  regionKey: string
  model: ForecastModel
  variable: GridWeatherVariable
  level: WeatherLevel
  forecastTime: string
}

export interface WeatherGridMeta {
  schemaVersion: '1.0'
  regionKey: string
  provider: string
  model: ForecastModel
  variable: GridWeatherVariable
  level: WeatherLevel
  run: string
  forecastTime: string
  unit: string
  nx: number
  ny: number
  west: number
  east: number
  south: number
  north: number
  resolution: number
  createdAt: string
  expiresAt: string
  noData: number
  /** Coverage contract for renderers/samplers. Waves are ocean-only; land cells must remain noData. */
  coverage?: 'global' | 'regional' | 'ocean'
  /** Meaning of noData. Waves use land-or-missing so land must not be rendered or sampled as zero. */
  noDataSemantics?: 'missing' | 'land-or-missing'
  /** Source of the grid overlay. Samples taken from this grid inherit this source context. */
  dataSource?: WeatherDataSource
  /** True only for generated emergency/demo grids. UI should not present it as live forecast data. */
  isSynthetic?: boolean
}

export interface RasterOverlayTime {
  /** Provider frame valid time. Keep ISO strings so UI, stores, and MapLibre glue can share the value. */
  time: string
  label?: string
}

export interface RasterOverlayQuality {
  /** Provider-internal approval that this raster source is intentional despite known visual risks such as NRT swath gaps. */
  providerApproved?: boolean
  /** True when a swath-like near-real-time source is intentionally allowed to render. */
  swathRiskAccepted?: boolean
  sourceMode?: 'near-real-time' | 'seamless-fallback'
  fallbackLayerId?: string
}

export interface RasterOverlayMeta {
  id: RasterOverlayId
  kind: 'raster'
  provider: string
  label: string
  urlTemplate: string
  available?: boolean
  sourceLabel?: string
  sourceUrl?: string
  documentationUrl?: string
  attribution?: string
  opacity?: number
  tileSize?: number
  minZoom?: number
  maxZoom?: number
  tileScheme?: 'xyz' | 'wmts-rest'
  bounds?: [number, number, number, number]
  times?: RasterOverlayTime[]
  activeTime?: string
  date?: string
  dateStrategy?: string
  quality?: RasterOverlayQuality
  createdAt?: string
  expiresAt?: string
  dataSource?: WeatherDataSource
  isSynthetic?: boolean
  errorReason?: string
}

export interface RasterOverlayRequest {
  id: RasterOverlayId
  date?: string
  signal?: AbortSignal
}

export interface MarineGridRequest extends Omit<WeatherRequest, 'variable' | 'level'> {
  variable: MarineGridWeatherVariable
  level: 'surface'
  /** Open-Meteo Marine hourly variable to fetch. MVP waves uses wave_height in meters. */
  marineVariable?: 'wave_height' | 'wave_direction' | 'wave_period'
}

export interface TropicalCycloneTrackPoint {
  time: string
  lat: number
  lon: number
  /** Maximum sustained wind in knots when provider supplies it. */
  windKt?: number
  /** Minimum central pressure in hPa when provider supplies it. */
  pressureHpa?: number
  category?: string
  status?: string
}

export interface TropicalCycloneFeature {
  id: string
  basin?: string
  name: string
  advisoryNumber?: string
  classification?: string
  status?: string
  lat: number
  lon: number
  movement?: string
  windKt?: number
  pressureHpa?: number
  observedAt?: string
  track?: TropicalCycloneTrackPoint[]
  forecastTrack?: TropicalCycloneTrackPoint[]
  sourceUrl?: string
}

export interface TropicalCycloneOverlayMeta {
  id: VectorWeatherLayerId
  kind: 'vector'
  provider: string
  label: string
  available: boolean
  features: TropicalCycloneFeature[]
  sourceLabel?: string
  sourceUrl?: string
  documentationUrl?: string
  attribution?: string
  createdAt?: string
  expiresAt?: string
  dataSource?: WeatherDataSource
  errorReason?: string
}

export interface TropicalCycloneOverlayRequest {
  id: VectorWeatherLayerId
  basin?: 'atlantic' | 'east-pacific' | 'central-pacific' | 'west-pacific' | 'global'
  signal?: AbortSignal
}

export interface WeatherTileManifest {
  key?: string
  variable: ExtendedGridWeatherVariable
  regionKey?: string
  model: ForecastModel
  level: WeatherLevel | 'surface'
  forecastTime: string
  source?: string
  mergeStrategy?: 'dedupe-first-valid'
  unit?: string
  west?: number
  east?: number
  south?: number
  north?: number
  tileSize?: number
  resolution?: number
  tiles: WeatherTileDescriptor[]
  createdAt?: string
  expiresAt?: string
  dataSource?: WeatherDataSource
}

export interface WeatherTileDescriptor {
  id?: string
  url?: string
  bbox?: [number, number, number, number]
  nx?: number
  ny?: number
  x?: number
  y?: number
  z?: number
  west?: number
  east?: number
  south?: number
  north?: number
  path?: string
  checksum?: string
  noData?: number
  createdAt?: string
  expiresAt?: string
  dataSource?: WeatherDataSource
}

export interface WeatherTileMergeRequest {
  manifest: WeatherTileManifest
  viewport?: [number, number, number, number]
  signal?: AbortSignal
}

export interface ScalarWeatherGrid {
  meta: WeatherGridMeta
  data: number[]
}

export interface WindGrid {
  meta: WeatherGridMeta
  u: number[]
  v: number[]
}

export type WeatherGrid = ScalarWeatherGrid | WindGrid

export interface PointWeatherDailyForecast {
  /** Local forecast date from the provider, formatted as YYYY-MM-DD. */
  date: string
  weatherCode?: number
  weatherLabel?: string
  /** Daily maximum 2 m temperature in Celsius. */
  temperatureMax: number
  /** Daily minimum 2 m temperature in Celsius. */
  temperatureMin: number
  /** Maximum daily precipitation probability in percent. */
  precipitationProbability?: number
  /** Total precipitation for the day in millimeters, including rain/showers/snow. */
  precipitationAmount?: number
  /** Rain-only total for the day in millimeters when available. */
  rainAmount?: number
  /** True when probability or amount indicates meaningful rain/precipitation. */
  hasRain?: boolean
  /** Provider timezone for this local forecast date, e.g. Asia/Tokyo. */
  timezone?: string
  timezoneAbbreviation?: string
  utcOffsetSeconds?: number
  dataSource?: WeatherDataSource
  isSynthetic?: boolean
}

export interface PointWeatherForecastDay extends PointWeatherDailyForecast {
  /** Legacy/UI date aliases accepted while 02 and 03 converge on dailyForecast.date. */
  forecastDate?: string
  day?: string
  /** Legacy/UI precipitation aliases accepted while 02 and 03 converge on precipitationAmount/rainAmount. */
  precipitation?: number
  rain?: number
}

export interface PointWeatherHourlyTrend {
  /** Provider forecast valid time for this trend sample. */
  time: string
  /** Coarse day part for compact meteogram rendering. */
  period: PointWeatherTrendPeriod
  temperature: number
  precipitationProbability?: number
  /** Preceding-hour precipitation amount in millimeters. */
  precipitationAmount?: number
  /** Preceding-hour rain amount in millimeters when available. */
  rainAmount?: number
  weatherCode?: number
  weatherLabel?: string
  /** Provider timezone for this local trend sample, e.g. Asia/Tokyo. */
  timezone?: string
  timezoneAbbreviation?: string
  utcOffsetSeconds?: number
  dataSource?: WeatherDataSource
  isSynthetic?: boolean
}

export interface WeatherValueContext {
  kind: 'overlay-grid' | 'surface-point-forecast'
  variable?: GridWeatherVariable
  model?: ForecastModel
  level?: WeatherLevel
  forecastTime?: string
}

/** Point forecast/current conditions for the clicked lat/lon. This is not an overlay grid sample. */
export interface PointWeather {
  regionKey: string
  /** Display name resolved from the clicked lat/lon. It must not be replaced with regionKey or region.name. */
  name: string
  lat: number
  lon: number
  weatherCode?: number
  weatherLabel?: string
  temperature: number
  temperatureMax?: number
  temperatureMin?: number
  apparentTemperature?: number
  windSpeed: number
  windDirection: string
  pressure: number
  /** Point forecast/current rain at the clicked lat/lon. It can differ from a rain overlay sample. */
  rain: number
  precipitationProbability?: number
  clouds: number
  humidity: number
  uvIndex?: number
  sunrise?: string
  sunset?: string
  /** Provider forecast valid time for this point weather payload. */
  forecastAt?: string
  /** Seven-day daily forecast for a Windy-like meteogram. */
  dailyForecast?: PointWeatherDailyForecast[]
  /**
   * UI-compatible alias for dailyForecast.
   * Keep both populated during the 02/03 contract handoff so existing panels can render 7-day trends.
   */
  forecastDays?: PointWeatherForecastDay[]
  /** Simplified hourly samples, usually morning/noon/evening, for trend bars. */
  hourlyTrend?: PointWeatherHourlyTrend[]
  /** Provider timezone for point forecast timestamps, e.g. Asia/Tokyo. */
  timezone?: string
  timezoneAbbreviation?: string
  utcOffsetSeconds?: number
  /** Source of the point forecast/current conditions, independent from the active overlay grid source. */
  dataSource?: WeatherDataSource
  /** Machine-readable context so UI can distinguish surface point details from active overlay samples. */
  detailContext?: WeatherValueContext
  isSynthetic?: boolean
  observedAt: string
}

export interface GridRequest extends WeatherRequest {
  signal?: AbortSignal
}

export interface PointWeatherParams {
  regionKey: string
  lat: number
  lon: number
  signal?: AbortSignal
}

export interface WeatherTimeline {
  model: ForecastModel
  frames: string[]
}

export interface TimelineRequest {
  model: ForecastModel
  start?: string
  frameCount?: number
}

export interface WeatherProvider {
  id: string
  getPointWeather(params: PointWeatherParams): Promise<PointWeather>
  getGrid(params: GridRequest): Promise<WeatherGrid>
  getTimeline(params: TimelineRequest): Promise<WeatherTimeline>
}

export interface WeatherLayer {
  id: WeatherVariable
  visible: boolean
  loadData(data: WeatherGrid): Promise<void> | void
  setTime(time: Date): void
  setOpacity(value: number): void
  render(): void
  resize(): void
  dispose(): void
}

/** Bilinear sampled value from the active WeatherGrid overlay at a click coordinate; not a point forecast. */
export interface SampledWeatherValue {
  variable: GridWeatherVariable
  label: string
  unit: string
  value: number
  formatted: string
  lat: number
  lon: number
  /** Machine-readable context for the active overlay grid that produced this picker sample. */
  gridContext?: WeatherValueContext
  /** Source quality inherited from the active overlay grid. Fallback waves remain displayable but are not live data. */
  dataSource?: WeatherDataSource
  /** True only for generated emergency/demo samples. UI should not present it as live forecast data. */
  isSynthetic?: boolean
}

export interface ScreenPoint {
  x: number
  y: number
}

export interface WeatherMapClick extends ScreenPoint {
  lng: number
  lat: number
}
