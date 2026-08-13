import { defineStore } from 'pinia'
import {
  isGridWeatherVariable,
  isRasterWeatherLayerId,
  normalizeWeatherLayerId,
  type ForecastModel,
  type GridWeatherVariable,
  type PerformanceLevel,
  type RasterWeatherLayerId,
  type WeatherLayerId,
  type WeatherLevel,
} from '../types/weather'

const FORECAST_MODELS = ['gfs', 'ecmwf', 'cma'] as const
const WEATHER_LEVELS = ['surface', '850', '500'] as const
const PERFORMANCE_LEVEL_IDS = ['auto', 'low', 'medium', 'high', 'ultra'] as const

const LAYER_LABELS: Record<WeatherLayerId, string> = {
  wind: '\u98ce\u573a',
  temperature: '\u6e29\u5ea6',
  rain: '\u964d\u96e8',
  clouds: '\u4e91\u91cf',
  pressure: '\u6c14\u538b',
  waves: '\u6d6a\u9ad8',
  radar: '\u96f7\u8fbe',
  satellite: '\u536b\u661f',
}

const LEVEL_LABELS: Record<WeatherLevel, string> = {
  surface: '\u5730\u9762',
  '850': '850 hPa',
  '500': '500 hPa',
}

const DEFAULT_OPACITY: Record<WeatherLayerId, number> = {
  wind: 0.46,
  temperature: 0.52,
  rain: 0.58,
  clouds: 0.5,
  pressure: 0.48,
  waves: 0.72,
  radar: 0.72,
  satellite: 0.68,
}

const PERFORMANCE_LEVEL_LABELS: Record<PerformanceLevel, string> = {
  auto: '\u81ea\u52a8',
  low: '\u4f4e',
  medium: '\u4e2d',
  high: '\u9ad8',
  ultra: '\u6781\u81f4',
}

export const useSettingsStore = defineStore('settings', {
  state: () => ({
    activeLayer: 'wind' as WeatherLayerId | string,
    model: 'gfs' as ForecastModel | string,
    level: 'surface' as WeatherLevel | string,
    layerOpacity: { ...DEFAULT_OPACITY },
    performanceLevel: 'auto' as PerformanceLevel | string,
    particlesEnabled: true,
    isolinesEnabled: true,
  }),
  getters: {
    resolvedActiveLayer: (state): WeatherLayerId => normalizeWeatherLayerId(state.activeLayer),
    resolvedModel: (state): ForecastModel => normalizeForecastModel(state.model),
    resolvedLevel: (state): WeatherLevel => normalizeWeatherLevel(state.level),
    resolvedPerformanceLevel: (state): PerformanceLevel => normalizePerformanceLevel(state.performanceLevel),
    activeLayerLabel(): string {
      return LAYER_LABELS[this.resolvedActiveLayer]
    },
    activeLayerKind(): 'grid' | 'raster' {
      return isGridWeatherVariable(this.resolvedActiveLayer) ? 'grid' : 'raster'
    },
    activeGridLayer(): GridWeatherVariable | null {
      return isGridWeatherVariable(this.resolvedActiveLayer) ? this.resolvedActiveLayer : null
    },
    activeRasterLayer(): RasterWeatherLayerId | null {
      return isRasterWeatherLayerId(this.resolvedActiveLayer) ? this.resolvedActiveLayer : null
    },
    isActiveGridLayer(): boolean {
      return this.activeGridLayer !== null
    },
    isActiveRasterLayer(): boolean {
      return this.activeRasterLayer !== null
    },
    levelLabel(): string {
      return LEVEL_LABELS[this.resolvedLevel]
    },
    activeGridLevel(): WeatherLevel {
      return this.activeGridLayer === 'waves' ? 'surface' : this.resolvedLevel
    },
    activeLevelLabel(): string {
      return LEVEL_LABELS[this.activeGridLevel]
    },
    performanceLevelLabel(): string {
      return PERFORMANCE_LEVEL_LABELS[this.resolvedPerformanceLevel]
    },
    activeOpacity(): number {
      return this.layerOpacity[this.resolvedActiveLayer]
    },
  },
  actions: {
    setActiveLayer(layer: WeatherLayerId | string) {
      this.activeLayer = normalizeWeatherLayerId(layer)
    },
    setModel(model: ForecastModel | string) {
      this.model = normalizeForecastModel(model)
    },
    setLevel(level: WeatherLevel | string) {
      this.level = normalizeWeatherLevel(level)
    },
    setPerformanceLevel(level: PerformanceLevel | string) {
      this.performanceLevel = normalizePerformanceLevel(level)
    },
    setActiveOpacity(value: number) {
      this.layerOpacity[this.resolvedActiveLayer] = Math.min(1, Math.max(0, value))
    },
    setParticlesEnabled(value: boolean) {
      this.particlesEnabled = value
    },
    setIsolinesEnabled(value: boolean) {
      this.isolinesEnabled = value
    },
  },
})

function normalizeForecastModel(model: unknown): ForecastModel {
  return typeof model === 'string' && (FORECAST_MODELS as readonly string[]).includes(model) ? model as ForecastModel : 'gfs'
}

function normalizeWeatherLevel(level: unknown): WeatherLevel {
  return typeof level === 'string' && (WEATHER_LEVELS as readonly string[]).includes(level) ? level as WeatherLevel : 'surface'
}

function normalizePerformanceLevel(level: unknown): PerformanceLevel {
  return typeof level === 'string' && (PERFORMANCE_LEVEL_IDS as readonly string[]).includes(level)
    ? level as PerformanceLevel
    : 'auto'
}
