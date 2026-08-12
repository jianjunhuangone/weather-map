import { describe, expect, it } from 'vitest'
import type { WeatherGridMeta } from '../../types/weather'
import { createPressureContourGeoJson, pressureThresholds } from './pressureContours'

const meta: WeatherGridMeta = {
  schemaVersion: '1.0',
  regionKey: 'test',
  provider: 'test',
  model: 'gfs',
  variable: 'pressure',
  level: 'surface',
  run: '2026-08-10T00:00:00Z',
  forecastTime: '2026-08-10T12:00:00Z',
  unit: 'hPa',
  nx: 4,
  ny: 4,
  west: 100,
  east: 104,
  south: 20,
  north: 24,
  resolution: 1,
  createdAt: '2026-08-10T00:00:00Z',
  expiresAt: '2026-08-11T00:00:00Z',
  noData: -9999,
}

describe('pressure contours', () => {
  it('uses 4 hPa thresholds for pressure isolines', () => {
    expect(pressureThresholds(1001, 1013, 4)).toEqual([1004, 1008, 1012])
  })

  it('creates clone-safe GeoJSON isolines from pressure grid values', () => {
    const geojson = createPressureContourGeoJson(
      [
        1000, 1002, 1004, 1006,
        1002, 1004, 1006, 1008,
        1004, 1006, 1008, 1010,
        1006, 1008, 1010, 1012,
      ],
      meta,
      4,
    )

    expect(geojson.type).toBe('FeatureCollection')
    expect(geojson.features.length).toBeGreaterThan(0)
    expect(geojson.features[0]?.properties?.value).toBeTypeOf('number')
    expect(() => structuredClone(geojson)).not.toThrow()
  })
})
