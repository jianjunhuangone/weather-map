import { describe, expect, it } from 'vitest'
import type { ScalarWeatherGrid, WeatherVariable } from '../../types/weather'
import { scalarVisualRange } from './scalarVisualRange'

function grid(variable: Exclude<WeatherVariable, 'wind'>, data: number[]): ScalarWeatherGrid {
  return {
    meta: {
      schemaVersion: '1.0',
      regionKey: 'global',
      provider: 'test',
      model: 'gfs',
      variable,
      level: 'surface',
      run: '2026-08-10T00:00:00Z',
      forecastTime: '2026-08-10T12:00:00Z',
      unit: variable === 'temperature' ? 'C' : variable === 'rain' ? 'mm/h' : variable === 'clouds' ? '%' : 'hPa',
      nx: data.length,
      ny: 1,
      west: 100,
      east: 110,
      south: 20,
      north: 30,
      resolution: 1,
      createdAt: '2026-08-10T00:00:00Z',
      expiresAt: '2026-08-11T00:00:00Z',
      noData: -9999,
    },
    data,
  }
}

describe('scalar visual range', () => {
  it('expands narrow temperature grids so local heat differences do not collapse into one color', () => {
    const range = scalarVisualRange(grid('temperature', [24, 24.6, 25.2, 25.8, 26.1, 26.4]))

    expect(range.max - range.min).toBeGreaterThanOrEqual(12)
    expect(range.localContrast).toBe(1)
    expect(range.min).toBeLessThan(24)
    expect(range.max).toBeGreaterThan(26)
  })

  it('uses a tighter dynamic pressure range so blue-green-red pressure differences stay visible', () => {
    const range = scalarVisualRange(grid('pressure', [1004, 1006, 1008, 1010, 1012, 1014]))

    expect(range.max - range.min).toBeGreaterThanOrEqual(14)
    expect(range.localContrast).toBeGreaterThan(0.9)
    expect(range.min).toBeLessThan(1004)
    expect(range.max).toBeGreaterThan(1014)
  })

  it('keeps low rain data visible without mapping every drizzle cell to the same blue bucket', () => {
    const range = scalarVisualRange(grid('rain', [0, 0.05, 0.12, 0.4, 0.8, 1.1]))

    expect(range.max - range.min).toBeGreaterThanOrEqual(3.2)
    expect(range.localContrast).toBeGreaterThan(0.85)
    expect(range.min).toBe(0)
  })

  it('falls back to the physical ramp when scalar data is empty', () => {
    const range = scalarVisualRange(grid('clouds', [-9999, -9999]))

    expect(range.min).toBe(0)
    expect(range.max).toBe(100)
  })
})
