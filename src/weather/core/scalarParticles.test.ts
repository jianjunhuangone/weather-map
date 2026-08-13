import { describe, expect, it } from 'vitest'
import type { ExtendedGridWeatherVariable } from '../../types/weather'
import {
  createScalarParticles,
  scalarParticleIntensity,
  scalarParticleKind,
  type ExtendedScalarWeatherGrid,
} from './scalarParticles'

function scalarGrid(variable: Exclude<ExtendedGridWeatherVariable, 'wind'>, data: number[]): ExtendedScalarWeatherGrid {
  return {
    meta: {
      schemaVersion: '1.0',
      regionKey: 'global',
      provider: 'test',
      model: 'gfs',
      variable,
      level: 'surface',
      run: '2026-08-08T00:00:00Z',
      forecastTime: '2026-08-08T12:00:00Z',
      unit: variable === 'pressure' ? 'hPa' : variable === 'clouds' ? '%' : variable === 'rain' ? 'mm/h' : variable === 'waves' ? 'm' : 'C',
      nx: 4,
      ny: 3,
      west: 100,
      east: 104,
      south: 20,
      north: 23,
      resolution: 1,
      createdAt: '2026-08-08T00:00:00Z',
      expiresAt: '2026-08-09T00:00:00Z',
      noData: -9999,
    },
    data,
  }
}

describe('scalar particle strategies', () => {
  it('uses distinct animation semantics for each scalar variable', () => {
    expect(scalarParticleKind('temperature')).toBe('heat-shimmer')
    expect(scalarParticleKind('rain')).toBe('rain-streak')
    expect(scalarParticleKind('clouds')).toBe('cloud-drift')
    expect(scalarParticleKind('pressure')).toBe('pressure-pulse')
    expect(scalarParticleKind('waves')).toBe('wave-ripple')
  })

  it('derives deterministic particles from grid values instead of random weather', () => {
    const grid = scalarGrid('rain', [0, 0, 4, 8, 0, 12, 18, 0, 0, 2, 6, 0])

    expect(createScalarParticles(grid, 6)).toEqual(createScalarParticles(grid, 6))
  })

  it('does not create fallback particles when scalar data has no signal', () => {
    expect(createScalarParticles(scalarGrid('rain', Array(12).fill(0)), 12)).toEqual([])
    expect(createScalarParticles(scalarGrid('temperature', Array(12).fill(-9999)), 12)).toEqual([])
    expect(createScalarParticles(scalarGrid('waves', Array(12).fill(-9999)), 12)).toEqual([])
  })

  it('keeps trace rain out of glyph particles and only adds icons for clear rain signal', () => {
    const dryOrTrace = createScalarParticles(scalarGrid('rain', [0, 0.05, 0.12, 0.2, 0, 0.18, 0.1, 0, 0, 0.19, 0.2, 0]), 24)
    const measurableRain = createScalarParticles(scalarGrid('rain', [0, 0.4, 1.2, 4.5, 0, 0.18, 6.2, 0, 0, 0.19, 0.2, 8.4]), 24)

    expect(dryOrTrace).toEqual([])
    expect(measurableRain.length).toBeGreaterThan(0)
    expect(measurableRain.every((particle) => particle.kind === 'rain-streak')).toBe(true)
    expect(measurableRain.every((particle) => particle.value > 3)).toBe(true)
  })

  it('increases rain glyph density and intensity with stronger rain values', () => {
    const lightRain = createScalarParticles(scalarGrid('rain', [0, 4, 0, 4.8, 0, 5.6, 0, 0, 6.4, 0, 0, 0]), 80)
    const heavyRain = createScalarParticles(scalarGrid('rain', [0, 12, 0, 18, 0, 24, 0, 0, 32, 0, 0, 0]), 80)

    expect(heavyRain.length).toBeGreaterThan(lightRain.length)
    expect(Math.max(...heavyRain.map((particle) => particle.intensity))).toBeGreaterThan(
      Math.max(...lightRain.map((particle) => particle.intensity)),
    )
  })

  it('changes particle intensity when the underlying scalar value changes', () => {
    const low = scalarParticleIntensity('temperature', 10, { min: 10, max: 35, mean: 22 })
    const high = scalarParticleIntensity('temperature', 34, { min: 10, max: 35, mean: 22 })

    expect(high).toBeGreaterThan(low)
  })

  it('derives wave ripples from wave_height strength without inventing direction', () => {
    const calm = scalarParticleIntensity('waves', 0.1, { min: 0, max: 8, mean: 2 })
    const rough = scalarParticleIntensity('waves', 6.5, { min: 0, max: 8, mean: 2 })
    const particles = createScalarParticles(scalarGrid('waves', [0, 0.1, 0.2, 1.4, -9999, 3.2, 7.5, 0, 0.5, 2.4, 5.8, -9999]), 5)

    expect(rough).toBeGreaterThan(calm)
    expect(particles.length).toBeGreaterThan(0)
    expect(particles.every((particle) => particle.kind === 'wave-ripple')).toBe(true)
    expect(particles.every((particle) => particle.value > 0)).toBe(true)
  })

  it('creates visible fallback wave ripples from valid ocean wave_height values only', () => {
    const fallbackGrid = scalarGrid('waves', [0.12, 0.35, -9999, 0.8, 1.6, 2.4, -9999, 0.2, 3.1, 4.2, -9999, 0.5])
    fallbackGrid.meta.dataSource = 'static-fallback'

    const particles = createScalarParticles(fallbackGrid, 12)

    expect(particles.length).toBeGreaterThan(0)
    expect(particles.every((particle) => particle.kind === 'wave-ripple')).toBe(true)
    expect(particles.every((particle) => particle.value !== fallbackGrid.meta.noData)).toBe(true)
  })

  it('does not create wave ripples from noData land cells along a sea-land boundary', () => {
    const boundaryGrid = scalarGrid('waves', [
      0.6, -9999, -9999, 1.2,
      1.8, -9999, -9999, 2.4,
      3.0, -9999, -9999, 3.6,
    ])

    const particles = createScalarParticles(boundaryGrid, 12)

    expect(particles.length).toBeGreaterThan(0)
    expect(particles.every((particle) => boundaryGrid.data[particle.gridY * boundaryGrid.meta.nx + particle.gridX] !== boundaryGrid.meta.noData)).toBe(true)
    expect(particles.every((particle) => particle.gridX !== 1 && particle.gridX !== 2)).toBe(true)
  })
})
