import { describe, expect, it } from 'vitest'
import { isFreshWeatherGrid, isValidWeatherGrid, isWindGrid } from './validation'
import type { WeatherGrid } from '../../types/weather'

const grid: WeatherGrid = {
  meta: {
    schemaVersion: '1.0',
    regionKey: 'cn_jiangxi_nanchang',
    provider: 'Static Fallback',
    model: 'gfs',
    variable: 'temperature',
    level: 'surface',
    run: '2026-08-08T00:00:00Z',
    forecastTime: '2026-08-08T12:00:00Z',
    unit: '°C',
    nx: 2,
    ny: 2,
    west: 115,
    east: 116,
    south: 28,
    north: 29,
    resolution: 0.5,
    createdAt: '2026-08-08T00:00:00Z',
    expiresAt: '2026-08-09T00:00:00Z',
    noData: -9999,
  },
  data: [22, 23, 24, 25],
}

describe('weather grid validation', () => {
  it('accepts a complete scalar grid matching the request', () => {
    expect(
      isValidWeatherGrid(grid, {
        regionKey: 'cn_jiangxi_nanchang',
        model: 'gfs',
        variable: 'temperature',
        level: 'surface',
        forecastTime: '2026-08-08T12:00:00Z',
      }),
    ).toBe(true)
  })

  it('rejects incomplete grid arrays', () => {
    expect(isValidWeatherGrid({ ...grid, data: [22] })).toBe(false)
  })

  it('does not treat missing or malformed u/v arrays as a wind grid', () => {
    expect(isWindGrid({ ...grid, meta: { ...grid.meta, variable: 'wind' } })).toBe(false)
    expect(isWindGrid({ ...grid, u: [1, 2], v: 'bad' })).toBe(false)
  })

  it('detects freshness from expiresAt', () => {
    expect(isFreshWeatherGrid(grid, new Date('2026-08-08T12:00:00Z'))).toBe(true)
    expect(isFreshWeatherGrid(grid, new Date('2026-08-10T12:00:00Z'))).toBe(false)
  })
})
