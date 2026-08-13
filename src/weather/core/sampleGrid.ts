import type {
  ExtendedGridWeatherVariable,
  SampledWeatherValue,
  ScalarWeatherGrid,
  WeatherGrid,
  WeatherGridMeta,
  WeatherVariable,
  WindGrid,
} from '../../types/weather'
import { isCelsiusTemperatureGrid } from './gridCompatibility'
import { isWindGrid } from './validation'

type ExtendedScalarWeatherGrid = Omit<ScalarWeatherGrid, 'meta'> & {
  meta: Omit<WeatherGridMeta, 'variable'> & { variable: ExtendedGridWeatherVariable }
}

type SampleableWeatherGrid = WeatherGrid | ExtendedScalarWeatherGrid

const LABELS: Record<ExtendedGridWeatherVariable, string> = {
  wind: '\u98ce\u901f',
  temperature: '\u6e29\u5ea6',
  rain: '\u964d\u96e8',
  clouds: '\u4e91\u91cf',
  pressure: '\u6c14\u538b',
  waves: '\u6d6a\u9ad8',
}

export function sampleGrid(grid: SampleableWeatherGrid, lon: number, lat: number): SampledWeatherValue | null {
  const { meta } = grid
  if (meta.variable === 'temperature' && !isCelsiusTemperatureGrid(grid as WeatherGrid)) return null
  if (lon < meta.west || lon > meta.east || lat < meta.south || lat > meta.north) return null

  const position = gridPosition(grid, lon, lat)
  const value = isWindGrid(grid)
    ? interpolateWindSpeed(grid, position.x, position.y)
    : interpolateScalar(grid, position.x, position.y)

  if (value === meta.noData || !Number.isFinite(value)) return null
  if (meta.variable === 'waves' && !hasCompleteScalarInterpolationCell(grid as ExtendedScalarWeatherGrid, position.x, position.y)) {
    return null
  }

  return {
    variable: meta.variable as WeatherVariable,
    label: LABELS[meta.variable],
    unit: meta.unit,
    value,
    formatted: `${formatValue(meta.variable, value)} ${meta.unit}`,
    lat,
    lon,
    gridContext: {
      kind: 'overlay-grid',
      variable: meta.variable,
      model: meta.model,
      level: meta.level,
      forecastTime: meta.forecastTime,
    },
    dataSource: meta.dataSource,
    isSynthetic: meta.isSynthetic,
  }
}

function gridPosition(grid: SampleableWeatherGrid, lon: number, lat: number): { x: number; y: number } {
  const { meta } = grid
  return {
    x: clamp(((lon - meta.west) / (meta.east - meta.west)) * (meta.nx - 1), 0, meta.nx - 1),
    y: clamp(((meta.north - lat) / (meta.north - meta.south)) * (meta.ny - 1), 0, meta.ny - 1),
  }
}

function interpolateScalar(grid: ExtendedScalarWeatherGrid, x: number, y: number): number {
  return bilinear(grid.data, grid.meta.nx, grid.meta.ny, x, y, grid.meta.noData)
}

function hasCompleteScalarInterpolationCell(grid: ExtendedScalarWeatherGrid, x: number, y: number): boolean {
  const { meta } = grid
  const x0 = clamp(Math.floor(x), 0, meta.nx - 1)
  const y0 = clamp(Math.floor(y), 0, meta.ny - 1)
  const x1 = clamp(x0 + 1, 0, meta.nx - 1)
  const y1 = clamp(y0 + 1, 0, meta.ny - 1)
  return [grid.data[y0 * meta.nx + x0], grid.data[y0 * meta.nx + x1], grid.data[y1 * meta.nx + x0], grid.data[y1 * meta.nx + x1]].every(
    (value) => Number.isFinite(value) && value !== meta.noData,
  )
}

function interpolateWindSpeed(grid: WindGrid, x: number, y: number): number {
  const u = bilinear(grid.u, grid.meta.nx, grid.meta.ny, x, y, grid.meta.noData)
  const v = bilinear(grid.v, grid.meta.nx, grid.meta.ny, x, y, grid.meta.noData)
  if (u === grid.meta.noData || v === grid.meta.noData) return grid.meta.noData
  return Math.hypot(u, v)
}

function bilinear(data: ArrayLike<number>, nx: number, ny: number, x: number, y: number, noData: number): number {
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

function formatValue(variable: ExtendedGridWeatherVariable, value: number): string {
  if (variable === 'pressure' || variable === 'clouds') return value.toFixed(0)
  return value.toFixed(1)
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
