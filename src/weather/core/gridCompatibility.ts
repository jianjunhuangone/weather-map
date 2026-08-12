import {
  isGridWeatherVariable,
  type WeatherGrid,
  type WeatherLayerId,
} from '../../types/weather'
import { isWindGrid } from './validation'

const CELSIUS_UNITS = new Set(['c', 'degc', 'celsius'])
const MAX_TEMPERATURE_SAMPLE_RESOLUTION_DEGREES = 8

export function isRenderableGridForLayer(grid: WeatherGrid | null, layer: WeatherLayerId): grid is WeatherGrid {
  if (!grid || !isGridWeatherVariable(layer)) return false
  if (grid.meta.variable !== layer) return false
  if (layer === 'temperature') return isCelsiusTemperatureGrid(grid)
  return true
}

export function isCelsiusTemperatureGrid(grid: WeatherGrid): boolean {
  if (isWindGrid(grid) || grid.meta.variable !== 'temperature') return false

  const unit = grid.meta.unit.trim().toLowerCase()
  if (!CELSIUS_UNITS.has(unit)) return false

  const values = grid.data.filter((value) => Number.isFinite(value) && value !== grid.meta.noData)
  if (!values.length) return false

  const min = Math.min(...values)
  const max = Math.max(...values)
  if (min < -95 || max > 75) return false

  const looksNormalized = min >= 0 && max <= 1.5 && values.some((value) => value > 0 && value < 1)
  if (looksNormalized) return false

  return !isCoarseStaticTemperatureFallback(grid)
}

export function isCoarseStaticTemperatureFallback(grid: WeatherGrid): boolean {
  if (isWindGrid(grid) || grid.meta.variable !== 'temperature') return false

  const isStaticFallback =
    grid.meta.dataSource === 'static-fallback' ||
    /staticfallback|fallback/i.test(grid.meta.provider)

  if (!isStaticFallback) return false

  const lonStep = Math.abs(grid.meta.east - grid.meta.west) / Math.max(1, grid.meta.nx - 1)
  const latStep = Math.abs(grid.meta.north - grid.meta.south) / Math.max(1, grid.meta.ny - 1)
  return Math.max(lonStep, latStep, grid.meta.resolution) > MAX_TEMPERATURE_SAMPLE_RESOLUTION_DEGREES
}
