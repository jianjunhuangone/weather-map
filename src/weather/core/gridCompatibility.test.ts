import { describe, expect, it } from 'vitest'
import type { ScalarWeatherGrid, WeatherGridMeta } from '../../types/weather'
import { isCelsiusTemperatureGrid, isCoarseStaticTemperatureFallback, isRenderableGridForLayer } from './gridCompatibility'

const baseMeta: WeatherGridMeta = {
  schemaVersion: '1.0',
  regionKey: 'global',
  provider: 'test',
  model: 'gfs',
  variable: 'temperature',
  level: 'surface',
  run: '2026-08-12T00:00:00Z',
  forecastTime: '2026-08-12T04:25:00Z',
  unit: 'C',
  nx: 2,
  ny: 2,
  west: 130,
  east: 131,
  south: 46,
  north: 47,
  resolution: 1,
  createdAt: '2026-08-12T00:00:00Z',
  expiresAt: '2026-08-12T06:00:00Z',
  noData: -9999,
}

describe('gridCompatibility', () => {
  it('accepts Celsius temperature grids for temperature rendering', () => {
    const grid = scalarGrid([27, 28, 26.5, 27.5])

    expect(isCelsiusTemperatureGrid(grid)).toBe(true)
    expect(isRenderableGridForLayer(grid, 'temperature')).toBe(true)
  })

  it('rejects Kelvin and normalized temperature grids before rendering', () => {
    expect(isRenderableGridForLayer(scalarGrid([300.15, 301.2, 299.8, 300.8], 'K'), 'temperature')).toBe(false)
    expect(isRenderableGridForLayer(scalarGrid([0.12, 0.44, 0.72, 0.91]), 'temperature')).toBe(false)
  })

  it('rejects coarse global static fallback temperature grids as exact render samples', () => {
    const grid = scalarGrid([-18, -8, -2, -12, 18, 24, 27, 21, 8, 14, 19, 11])
    grid.meta.provider = 'GlobalStaticFallback'
    grid.meta.dataSource = 'static-fallback'
    grid.meta.nx = 4
    grid.meta.ny = 3
    grid.meta.west = -180
    grid.meta.east = 180
    grid.meta.south = -90
    grid.meta.north = 90
    grid.meta.resolution = 90

    expect(isCoarseStaticTemperatureFallback(grid)).toBe(true)
    expect(isRenderableGridForLayer(grid, 'temperature')).toBe(false)
  })

  it('rejects stale variable matches from other active layers', () => {
    expect(isRenderableGridForLayer(scalarGrid([27, 28, 26.5, 27.5]), 'rain')).toBe(false)
  })
})

function scalarGrid(data: number[], unit = 'C'): ScalarWeatherGrid {
  return {
    meta: {
      ...baseMeta,
      unit,
    },
    data,
  }
}
