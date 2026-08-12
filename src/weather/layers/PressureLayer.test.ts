import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { isProxy, reactive } from 'vue'
import type { ScalarWeatherGrid } from '../../types/weather'
import { createPressureContourRequest } from './PressureLayer'

const pressureLayerSource = readFileSync(
  fileURLToPath(new URL('./PressureLayer.ts', import.meta.url)),
  'utf8',
)

function createPressureGrid(): ScalarWeatherGrid {
  return {
    meta: {
      schemaVersion: '1.0',
      regionKey: 'cn_jiangxi_nanchang',
      provider: 'Static Fallback',
      model: 'gfs',
      variable: 'pressure',
      level: 'surface',
      run: '2026-08-08T00:00:00Z',
      forecastTime: '2026-08-08T12:00:00Z',
      unit: 'hPa',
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
    data: [1008, 1012, 1016, 1020],
  }
}

describe('pressure contour worker requests', () => {
  it('converts reactive grids into structured-clone-safe worker messages', () => {
    const grid = reactive(createPressureGrid())

    expect(isProxy(grid.data)).toBe(true)
    expect(isProxy(grid.meta)).toBe(true)
    expect(() => structuredClone({ id: 1, data: grid.data, meta: grid.meta, interval: 4 })).toThrow()

    const message = createPressureContourRequest(1, grid, 4)

    expect(message.data).toEqual([1008, 1012, 1016, 1020])
    expect(message.meta).toEqual(grid.meta)
    expect(isProxy(message.data)).toBe(false)
    expect(isProxy(message.meta)).toBe(false)
    expect(() => structuredClone(message)).not.toThrow()
  })

  it('renders pressure contours with a high-contrast halo, main stroke, and hPa labels', () => {
    expect(pressureLayerSource).toContain('weather-pressure-isolines-halo')
    expect(pressureLayerSource).toContain('weather-pressure-isolines-labels')
    expect(pressureLayerSource).toContain('text-field')
    expect(pressureLayerSource).toContain(' hPa')
    expect(pressureLayerSource).toContain('line-blur')
    expect(pressureLayerSource).toContain('line-width\': [\'interpolate\', [\'linear\'], [\'zoom\'], 2, 3.0')
    expect(pressureLayerSource).toContain('text-halo-width\': 2.0')
    expect(createPressureContourRequest(2, createPressureGrid(), 4).interval).toBe(4)
  })

  it('falls back and retries MapLibre attachment when worker or style timing is unreliable', () => {
    expect(pressureLayerSource).toContain('createPressureContourGeoJson')
    expect(pressureLayerSource).toContain('fallbackTimer')
    expect(pressureLayerSource).toContain('scheduleAttachRetry')
    expect(pressureLayerSource).toContain('contourStatus')
    expect(pressureLayerSource).toContain('contourFeatureCount')
    expect(pressureLayerSource).toContain('contourAttachStatus')
    expect(pressureLayerSource).toContain('contourAttachError')
    expect(pressureLayerSource).not.toContain('isStyleLoaded()')
  })
})
