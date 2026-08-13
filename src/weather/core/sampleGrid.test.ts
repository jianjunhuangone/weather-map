import { describe, expect, it } from 'vitest'
import type { ScalarWeatherGrid, WindGrid } from '../../types/weather'
import type { ExtendedScalarWeatherGrid } from './scalarParticles'
import { sampleGrid } from './sampleGrid'

const baseMeta = {
  schemaVersion: '1.0',
  regionKey: 'global',
  provider: 'test',
  model: 'gfs',
  level: 'surface',
  run: '2026-08-08T00:00:00Z',
  forecastTime: '2026-08-08T12:00:00Z',
  nx: 2,
  ny: 2,
  west: 100,
  east: 102,
  south: 20,
  north: 22,
  resolution: 1,
  createdAt: '2026-08-08T00:00:00Z',
  expiresAt: '2026-08-09T00:00:00Z',
  noData: -9999,
} as const

describe('sampleGrid', () => {
  it('samples scalar fields with bilinear interpolation instead of nearest zero cell', () => {
    const grid: ScalarWeatherGrid = {
      meta: {
        ...baseMeta,
        variable: 'rain',
        unit: 'mm/h',
      },
      data: [0, 4, 2, 6],
    }

    const sample = sampleGrid(grid, 101, 21)

    expect(sample?.value).toBeCloseTo(3)
    expect(sample?.formatted).toBe('3.0 mm/h')
  })

  it('samples wind speed from interpolated u/v vectors', () => {
    const grid: WindGrid = {
      meta: {
        ...baseMeta,
        variable: 'wind',
        unit: 'm/s',
      },
      u: [0, 2, 4, 6],
      v: [0, 0, 0, 0],
    }

    expect(sampleGrid(grid, 101, 21)?.value).toBeCloseTo(3)
  })

  it('samples waves as meter-based scalar wave height', () => {
    const grid: ExtendedScalarWeatherGrid = {
      meta: {
        ...baseMeta,
        variable: 'waves',
        unit: 'm',
      },
      data: [0.2, 1.2, 2.4, 4.4],
    }

    const sample = sampleGrid(grid, 101, 21)

    expect(sample?.label).toBe('\u6d6a\u9ad8')
    expect(sample?.value).toBeCloseTo(2.05)
    expect(sample?.formatted).toBe('2.1 m')
  })

  it('does not interpolate waves onto land or noData nearest cells', () => {
    const grid: ExtendedScalarWeatherGrid = {
      meta: {
        ...baseMeta,
        variable: 'waves',
        unit: 'm',
        nx: 3,
        ny: 3,
        west: 100,
        east: 103,
        south: 20,
        north: 23,
      },
      data: [
        1.2, 1.6, 1.9,
        1.1, -9999, 2.2,
        0.8, 1.4, 2.0,
      ],
    }

    expect(sampleGrid(grid, 101.5, 21.5)).toBeNull()
    expect(sampleGrid(grid, 102.7, 22.7)).toBeNull()
  })

  it('does not interpolate waves across noData land or coastline cells', () => {
    const grid: ExtendedScalarWeatherGrid = {
      meta: {
        ...baseMeta,
        variable: 'waves',
        unit: 'm',
      },
      data: [-9999, 1.2, 2.4, 4.4],
    }

    expect(sampleGrid(grid, 101, 21)).toBeNull()
  })

  it('samples waves inside a complete ocean interpolation cell', () => {
    const grid: ExtendedScalarWeatherGrid = {
      meta: {
        ...baseMeta,
        variable: 'waves',
        unit: 'm',
        nx: 3,
        ny: 3,
        west: 100,
        east: 103,
        south: 20,
        north: 23,
      },
      data: [
        1.2, 1.6, 1.9,
        1.1, 1.5, 2.2,
        0.8, 1.4, 2.0,
      ],
    }

    expect(sampleGrid(grid, 102.7, 22.7)?.formatted).toBe('1.9 m')
  })

  it('samples fallback waves when ocean cells contain valid wave_height values', () => {
    const grid: ExtendedScalarWeatherGrid = {
      meta: {
        ...baseMeta,
        provider: 'MarineFallback',
        variable: 'waves',
        unit: 'm',
        dataSource: 'static-fallback',
      },
      data: [0.4, 1.0, 1.8, 3.2],
    }

    const sample = sampleGrid(grid, 101, 21)

    expect(sample?.label).toBe('\u6d6a\u9ad8')
    expect(sample?.value).toBeCloseTo(1.6)
    expect(sample?.formatted).toBe('1.6 m')
  })

  it('does not sample static fallback waves on land noData cells', () => {
    const grid: ExtendedScalarWeatherGrid = {
      meta: {
        ...baseMeta,
        provider: 'MarineFallback',
        variable: 'waves',
        unit: 'm',
        dataSource: 'static-fallback',
        coverage: 'ocean',
        noDataSemantics: 'land-or-missing',
      },
      data: [-9999, -9999, 1.8, 3.2],
    }

    expect(sampleGrid(grid, 101, 21)).toBeNull()
  })

  it('samples temperature from the raw Celsius grid value with overlay context', () => {
    const grid: ScalarWeatherGrid = {
      meta: {
        ...baseMeta,
        variable: 'temperature',
        unit: 'C',
        west: 130,
        east: 131,
        south: 46,
        north: 47,
        forecastTime: '2026-08-12T04:25:00Z',
      },
      data: [26, 28, 25, 27],
    }

    const sample = sampleGrid(grid, 130.801, 46.411)

    expect(sample?.value).toBeCloseTo(27.013)
    expect(sample?.formatted).toBe('27.0 C')
    expect(sample?.gridContext).toEqual({
      kind: 'overlay-grid',
      variable: 'temperature',
      model: 'gfs',
      level: 'surface',
      forecastTime: '2026-08-12T04:25:00Z',
    })
  })

  it('does not sample coarse static fallback temperature as the clicked surface value', () => {
    const grid: ScalarWeatherGrid = {
      meta: {
        ...baseMeta,
        provider: 'GlobalStaticFallback',
        variable: 'temperature',
        unit: 'C',
        nx: 4,
        ny: 3,
        west: -180,
        east: 180,
        south: -90,
        north: 90,
        resolution: 90,
        dataSource: 'static-fallback',
      },
      data: [-18, -8, -2, -12, 18, 24, 27, 21, 8, 14, 19, 11],
    }

    expect(sampleGrid(grid, 130.801, 46.411)).toBeNull()
  })

  it('keeps north-to-south row ordering for real provider-shaped temperature grids', () => {
    const grid: ScalarWeatherGrid = {
      meta: {
        ...baseMeta,
        provider: 'Open-Meteo Forecast',
        variable: 'temperature',
        unit: 'C',
        nx: 3,
        ny: 3,
        west: 129,
        east: 132,
        south: 45,
        north: 48,
        resolution: 1.5,
        dataSource: 'forecast-api',
      },
      data: [
        24, 25, 26,
        27, 28, 29,
        30, 31, 32,
      ],
    }

    expect(sampleGrid(grid, 130.5, 47.8)?.value).toBeCloseTo(25.4)
    expect(sampleGrid(grid, 130.5, 45.2)?.value).toBeCloseTo(30.6)
  })
})
