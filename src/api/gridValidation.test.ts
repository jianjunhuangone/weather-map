import { describe, expect, it } from 'vitest'
import { validateWeatherGrid } from './gridValidation'

describe('gridValidation waves range', () => {
  it('accepts meter-based wave_height grids with transparent noData land cells', () => {
    expect(validateWeatherGrid(wavesGrid([0.1, 1.4, -9999, 6.8]))).toEqual({ ok: true })
  })

  it('rejects impossible negative or extreme wave heights', () => {
    expect(validateWeatherGrid(wavesGrid([0.1, -0.2, 1.4, 2.1]))).toEqual({
      ok: false,
      reason: 'invalid scalar series',
    })
    expect(validateWeatherGrid(wavesGrid([0.1, 1.4, 41, 2.1]))).toEqual({
      ok: false,
      reason: 'invalid scalar series',
    })
  })

  it('accepts unavailable waves grids only when all cells are noData', () => {
    expect(validateWeatherGrid(wavesGrid([-9999, -9999, -9999, -9999], 'unavailable'))).toEqual({ ok: true })
    expect(validateWeatherGrid(wavesGrid([-9999, 1.2, -9999, -9999], 'unavailable'))).toEqual({
      ok: false,
      reason: 'invalid scalar series',
    })
  })
})

function wavesGrid(data: number[], dataSource: 'forecast-api' | 'unavailable' = 'forecast-api'): unknown {
  return {
    meta: {
      schemaVersion: '1.0',
      regionKey: 'global',
      provider: 'Open-Meteo Marine',
      model: 'gfs',
      variable: 'waves',
      level: 'surface',
      run: '2026-08-11T00:00:00Z',
      forecastTime: '2026-08-11T12:00:00Z',
      unit: 'm',
      nx: 2,
      ny: 2,
      west: -180,
      east: 180,
      south: -85,
      north: 85,
      resolution: 1,
      createdAt: '2026-08-11T00:00:00Z',
      expiresAt: '2026-08-12T00:00:00Z',
      noData: -9999,
      dataSource,
      isSynthetic: false,
    },
    data,
  }
}
