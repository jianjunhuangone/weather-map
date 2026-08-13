import { defineStore } from 'pinia'
import { watch } from 'vue'
import { useSettingsStore } from './settingsStore'
import { WeatherDataManager } from '../api/WeatherDataManager'
import { RegionRepository } from '../region/RegionRepository'
import { RegionResolver } from '../region/RegionResolver'
import { sampleGrid } from '../weather/core/sampleGrid'
import { isGridWeatherVariable } from '../types/weather'
import type {
  PointWeather,
  RasterOverlayMeta,
  RasterWeatherLayerId,
  Region,
  SampledWeatherValue,
  ScreenPoint,
  WeatherGrid,
  WeatherGridMeta,
  WeatherMapClick,
  WeatherTimeline,
} from '../types/weather'

type PlaybackSpeed = 'slow' | 'normal' | 'fast'

const DEFAULT_REGION_KEY = 'cn_jiangxi_nanchang'
const WEATHER_GRID_REGION_KEY = 'global'
const RASTER_OVERLAY_GLOBAL_KEYS = ['__MAP_CLOUD_TILE_OVERLAYS__', '__MAP_CLOUD_RASTER_OVERLAYS__'] as const
const POINT_TEMPERATURE_GRID_MISMATCH_C = 8

export const useWeatherStore = defineStore('weather', {
  state: () => ({
    regions: [] as Region[],
    region: null as Region | null,
    mapTarget: null as Region | null,
    currentGrid: null as WeatherGrid | null,
    rasterOverlays: {} as Partial<Record<RasterWeatherLayerId, RasterOverlayMeta | null>>,
    sample: null as SampledWeatherValue | null,
    sampleAnchor: null as ScreenPoint | null,
    popup: null as PointWeather | null,
    pointDetail: null as PointWeather | null,
    timeline: { model: 'gfs', frames: [] } as WeatherTimeline,
    forecastTime: new Date().toISOString(),
    loading: false,
    error: '',
    rasterLoading: false,
    rasterError: '',
    isPlaying: false,
    playbackSpeed: 'normal' as PlaybackSpeed,
    playbackTimer: 0,
    gridRequestId: 0,
    inspectionRequestId: 0,
    rasterOverlayRequestId: 0,
  }),
  actions: {
    async bootstrap() {
      const settings = useSettingsStore()
      this.regions = await RegionRepository.load()
      this.region = this.regions.find((item) => item.regionKey === DEFAULT_REGION_KEY) ?? this.regions[0] ?? null
      this.timeline = await WeatherDataManager.getTimeline({ model: settings.resolvedModel, frameCount: 32 })
      this.forecastTime = this.timeline.frames[0] ?? new Date().toISOString()
      this.bindSettings(settings)
      await this.loadActiveGrid()
    },
    bindSettings(settings: ReturnType<typeof useSettingsStore>) {
      watch(
        () => [settings.activeGridLayer, settings.resolvedModel, settings.activeGridLevel, this.forecastTime],
        () => {
          void this.loadActiveGrid()
        },
      )
      watch(
        () => settings.activeRasterLayer,
        () => {
          void this.loadActiveRasterOverlay()
        },
      )
    },
    async loadActiveGrid() {
      const settings = useSettingsStore()
      const activeLayer = settings.resolvedActiveLayer
      const activeGridLevel = settings.activeGridLevel
      const requestId = this.gridRequestId + 1
      this.gridRequestId = requestId
      this.sample = null
      if (!isGridWeatherVariable(activeLayer)) {
        this.currentGrid = null
        this.error = ''
        this.loading = false
        return
      }

      this.loading = true
      this.error = ''
      try {
        const grid = await WeatherDataManager.getWeatherData({
          regionKey: WEATHER_GRID_REGION_KEY,
          model: settings.resolvedModel,
          variable: activeLayer,
          level: activeGridLevel,
          forecastTime: this.forecastTime,
        })
        if (requestId !== this.gridRequestId) return
        const normalizedGrid = normalizeGridRuntimeContract(grid)
        this.currentGrid = normalizedGrid
        this.error = getGridStatusMessage(normalizedGrid)
      } catch (error) {
        if (requestId !== this.gridRequestId) return
        this.error = error instanceof Error ? error.message : '天气数据暂时不可用'
      } finally {
        if (requestId === this.gridRequestId) this.loading = false
      }
    },
    async loadActiveRasterOverlay() {
      const settings = useSettingsStore()
      const layer = settings.activeRasterLayer
      if (!layer) {
        this.rasterLoading = false
        this.rasterError = ''
        return
      }

      const requestId = this.rasterOverlayRequestId + 1
      this.rasterOverlayRequestId = requestId
      this.rasterLoading = true
      this.rasterError = ''
      try {
        const meta = await WeatherDataManager.getRasterOverlay({ id: layer })
        if (requestId !== this.rasterOverlayRequestId) return
        this.rasterOverlays[layer] = meta
        publishRasterOverlayMeta(layer, meta)
        this.rasterError = meta.available === false ? (meta.errorReason ?? `${layer} raster overlay unavailable`) : ''
      } catch (error) {
        if (requestId !== this.rasterOverlayRequestId) return
        const meta = createUnavailableRasterOverlayMeta(layer, error)
        this.rasterOverlays[layer] = meta
        publishRasterOverlayMeta(layer, meta)
        this.rasterError = meta.errorReason ?? ''
      } finally {
        if (requestId === this.rasterOverlayRequestId) this.rasterLoading = false
      }
    },
    async selectRegion(region: Region) {
      this.region = region
      this.mapTarget = region
    },
    async resolveMapCenter(payload: { lng: number; lat: number }) {
      const resolved = RegionResolver.resolveMapCenter(payload.lng, payload.lat, this.regions)
      if (resolved && resolved.regionKey !== this.region?.regionKey) {
        this.region = resolved
        await this.loadActiveGrid()
      }
    },
    async inspectPoint(payload: WeatherMapClick) {
      const settings = useSettingsStore()
      const activeLayer = settings.resolvedActiveLayer
      const requestId = this.inspectionRequestId + 1
      this.inspectionRequestId = requestId
      this.sampleAnchor = { x: payload.x, y: payload.y }
      if (
        this.currentGrid &&
        isGridWeatherVariable(activeLayer) &&
        this.currentGrid.meta.variable === activeLayer &&
        this.currentGrid.meta.model === settings.resolvedModel &&
        this.currentGrid.meta.level === settings.activeGridLevel &&
        this.currentGrid.meta.forecastTime === this.forecastTime
      ) {
        this.sample = sampleGrid(this.currentGrid, payload.lng, payload.lat)
      } else {
        this.sample = null
      }

      const region = RegionResolver.resolveClick(payload.lng, payload.lat, this.regions) ?? this.region
      if (!region) {
        this.popup = null
        this.pointDetail = null
        return
      }

      try {
        const point = await WeatherDataManager.getPointWeather({
          regionKey: region.regionKey,
          lat: payload.lat,
          lon: payload.lng,
        })
        if (requestId !== this.inspectionRequestId) return
        this.setInspectionPoint(point, settings)
      } catch {
        const point = WeatherDataManager.getFallbackPointWeather(
          createPointFallbackRegion(region, payload),
          payload.lat,
          payload.lng,
        )
        if (requestId !== this.inspectionRequestId) return
        this.setInspectionPoint(point, settings)
      }
    },
    setInspectionPoint(point: PointWeather, settings = useSettingsStore()) {
      this.pointDetail = normalizePointWeatherForecast(point, settings)
      this.sample = reconcilePointDetailSample(this.sample, this.pointDetail)
      this.popup = null
    },
    closePopup() {
      this.popup = null
    },
    closePointDetail() {
      this.pointDetail = null
      if (!this.popup) {
        this.sample = null
        this.sampleAnchor = null
      }
    },
    closeInspection() {
      this.sample = null
      this.sampleAnchor = null
      this.popup = null
      this.pointDetail = null
    },
    setInspectionAnchor(anchor: ScreenPoint | null) {
      if (!this.sample && !this.pointDetail && !this.popup) return
      this.sampleAnchor = anchor
    },
    setForecastTime(time: string) {
      this.forecastTime = time
    },
    togglePlayback() {
      this.isPlaying = !this.isPlaying
      window.clearInterval(this.playbackTimer)

      if (!this.isPlaying) return

      const delay = this.playbackSpeed === 'slow' ? 900 : this.playbackSpeed === 'fast' ? 280 : 500
      this.playbackTimer = window.setInterval(() => {
        const currentIndex = Math.max(0, this.timeline.frames.indexOf(this.forecastTime))
        const nextIndex = (currentIndex + 1) % Math.max(1, this.timeline.frames.length)
        this.forecastTime = this.timeline.frames[nextIndex] ?? this.forecastTime
      }, delay)
    },
    setPlaybackSpeed(speed: PlaybackSpeed) {
      this.playbackSpeed = speed
      if (this.isPlaying) {
        this.togglePlayback()
        this.togglePlayback()
      }
    },
  },
})

function createPointFallbackRegion(region: Region, payload: WeatherMapClick): Region {
  return {
    ...region,
    name: formatPointLabel(payload.lat, payload.lng),
  }
}

function formatPointLabel(lat: number, lng: number): string {
  return `${lat.toFixed(2)}, ${lng.toFixed(2)}`
}

function normalizePointWeatherForecast(point: PointWeather, settings: ReturnType<typeof useSettingsStore>): PointWeather {
  const dailyForecast = point.dailyForecast ?? point.forecastDays
  const detailContext = point.detailContext ?? {
    kind: 'surface-point-forecast' as const,
    variable: 'temperature' as const,
    model: settings.resolvedModel,
    level: 'surface' as const,
    forecastTime: point.forecastAt ?? point.observedAt,
  }

  if (!dailyForecast) {
    return {
      ...point,
      detailContext,
    }
  }

  return {
    ...point,
    detailContext,
    dailyForecast,
    forecastDays: point.forecastDays ?? dailyForecast,
  }
}

function reconcilePointDetailSample(sample: SampledWeatherValue | null, point: PointWeather): SampledWeatherValue | null {
  if (!sample || sample.variable !== 'temperature' || !hasTrustedPointTemperature(point)) return sample

  const context = sample.gridContext
  if (!context || context.kind !== 'overlay-grid' || context.level !== 'surface') return null
  if (!Number.isFinite(sample.value)) return null

  const difference = Math.abs(sample.value - point.temperature)
  return difference > POINT_TEMPERATURE_GRID_MISMATCH_C ? null : sample
}

function hasTrustedPointTemperature(point: PointWeather): boolean {
  if (!Number.isFinite(point.temperature) || point.isSynthetic === true) return false
  if (point.dataSource === 'forecast-api') return true

  return point.isSynthetic === false && point.dataSource !== 'synthetic' && point.dataSource !== 'unavailable'
}

function normalizeGridRuntimeContract(grid: WeatherGrid): WeatherGrid {
  if (grid.meta.variable !== 'waves') return grid
  return {
    ...grid,
    meta: {
      ...grid.meta,
      coverage: 'ocean',
      noDataSemantics: 'land-or-missing',
    },
  }
}

function getGridStatusMessage(grid: WeatherGrid): string {
  if (grid.meta.variable !== 'waves') return ''
  if (grid.meta.dataSource === 'fallback' || grid.meta.dataSource === 'static-fallback') return '海浪数据为备用预报'
  if (grid.meta.dataSource === 'unavailable' || !hasAnyGridValue(grid)) return '暂无海浪数据'
  return ''
}

function hasAnyGridValue(grid: WeatherGrid): boolean {
  if ('data' in grid) return hasAnySeriesValue(grid.data, grid.meta)
  return hasAnySeriesValue(grid.u, grid.meta) && hasAnySeriesValue(grid.v, grid.meta)
}

function hasAnySeriesValue(values: ArrayLike<number>, meta: WeatherGridMeta): boolean {
  for (let index = 0; index < values.length; index += 1) {
    const value = values[index]
    if (Number.isFinite(value) && value !== meta.noData) return true
  }
  return false
}

function publishRasterOverlayMeta(layer: RasterWeatherLayerId, meta: RasterOverlayMeta): void {
  for (const key of RASTER_OVERLAY_GLOBAL_KEYS) {
    const registry = ((globalThis as Record<string, unknown>)[key] ?? {}) as Partial<
      Record<RasterWeatherLayerId, RasterOverlayMeta>
    >
    registry[layer] = meta
    ;(globalThis as Record<string, unknown>)[key] = registry
  }
}

function createUnavailableRasterOverlayMeta(layer: RasterWeatherLayerId, error: unknown): RasterOverlayMeta {
  return {
    id: layer,
    kind: 'raster',
    provider: layer === 'radar' ? 'RainViewer Public Weather Maps API' : 'NASA GIBS WMTS EPSG:3857',
    label: layer === 'radar' ? 'Radar' : 'Satellite',
    urlTemplate: '',
    available: false,
    dataSource: 'unavailable',
    errorReason: error instanceof Error ? error.message : String(error),
  }
}
