import type { ExtendedGridWeatherVariable, ScalarWeatherGrid, WeatherGridMeta } from '../../types/weather'
import { WEATHER_RAMPS } from './colorRamps'

export type ScalarParticleKind = 'heat-shimmer' | 'rain-streak' | 'cloud-drift' | 'pressure-pulse' | 'wave-ripple'

export interface ScalarParticle {
  kind: ScalarParticleKind
  gridX: number
  gridY: number
  lon: number
  lat: number
  value: number
  intensity: number
  phase: number
}

export type ExtendedScalarWeatherGrid = Omit<ScalarWeatherGrid, 'meta'> & {
  meta: Omit<WeatherGridMeta, 'variable'> & { variable: ExtendedGridWeatherVariable }
}

export function createScalarParticles(grid: ExtendedScalarWeatherGrid, maxParticles = 520): ScalarParticle[] {
  const variable = grid.meta.variable
  if (variable === 'wind') return []

  const values = finiteScalarValues(grid)
  if (!values.length) return []

  const range = scalarRange(grid, values)
  const candidates: ScalarParticle[] = []

  for (let index = 0; index < grid.data.length; index += 1) {
    const value = grid.data[index] ?? grid.meta.noData
    if (!Number.isFinite(value) || value === grid.meta.noData) continue

    const gridX = index % grid.meta.nx
    const gridY = Math.floor(index / grid.meta.nx)
    const intensity = scalarParticleIntensity(variable, value, range)
    if (intensity <= 0) continue

    if (variable === 'rain') {
      if (intensity < 0.16) continue
      const copies = Math.max(1, Math.min(7, Math.ceil((intensity - 0.12) * 8)))
      for (let copy = 0; copy < copies; copy += 1) {
        const phase = deterministicPhase(index * 31 + copy, value)
        const phaseB = deterministicPhase(index * 47 + copy * 7, value + 3.17)
        candidates.push({
          kind: 'rain-streak',
          gridX,
          gridY,
          lon: gridCellLon(grid, gridX, phase),
          lat: gridCellLat(grid, gridY, phaseB),
          value,
          intensity: Math.min(1, intensity * (0.72 + phaseB * 0.42)),
          phase,
        })
      }
      continue
    }

    candidates.push({
      kind: scalarParticleKind(variable),
      gridX,
      gridY,
      lon: gridPointLon(grid, gridX),
      lat: gridPointLat(grid, gridY),
      value,
      intensity,
      phase: deterministicPhase(index, value),
    })
  }

  candidates.sort((a, b) => b.intensity - a.intensity || a.phase - b.phase)

  const limit = Math.max(0, Math.floor(maxParticles))
  if (candidates.length <= limit) return candidates

  const step = candidates.length / limit
  return Array.from({ length: limit }, (_, index) => candidates[Math.floor(index * step)]).filter(Boolean)
}

export function scalarParticleKind(variable: ExtendedGridWeatherVariable): ScalarParticleKind {
  if (variable === 'temperature') return 'heat-shimmer'
  if (variable === 'rain') return 'rain-streak'
  if (variable === 'clouds') return 'cloud-drift'
  if (variable === 'waves') return 'wave-ripple'
  return 'pressure-pulse'
}

export function scalarParticleIntensity(
  variable: ExtendedGridWeatherVariable,
  value: number,
  range: { min: number; max: number; mean: number },
): number {
  if (!Number.isFinite(value)) return 0

  if (variable === 'pressure') {
    const span = Math.max(1, range.max - range.min)
    return smoothIntensity(Math.abs(value - range.mean) / span, 0.08, 0.42)
  }

  const ramp = WEATHER_RAMPS[variable]
  const normalized = (value - ramp.min) / Math.max(0.0001, ramp.max - ramp.min)

  if (variable === 'rain') return smoothIntensity(normalized, 0.004, 0.30)
  if (variable === 'clouds') return smoothIntensity(normalized, 0.18, 0.78)
  if (variable === 'temperature') return smoothIntensity(normalized, 0.42, 0.86)
  if (variable === 'waves') return smoothIntensity(normalized, 0.025, 0.72)
  return 0
}

function scalarRange(grid: ExtendedScalarWeatherGrid, values: number[]): { min: number; max: number; mean: number } {
  const ramp = WEATHER_RAMPS[grid.meta.variable]
  const min = Math.min(...values)
  const max = Math.max(...values)
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length

  return {
    min: Number.isFinite(min) ? min : ramp.min,
    max: Number.isFinite(max) ? max : ramp.max,
    mean: Number.isFinite(mean) ? mean : (ramp.min + ramp.max) / 2,
  }
}

function finiteScalarValues(grid: ExtendedScalarWeatherGrid): number[] {
  return grid.data.filter((value) => Number.isFinite(value) && value !== grid.meta.noData)
}

function gridPointLon(grid: ExtendedScalarWeatherGrid, gridX: number): number {
  return grid.meta.west + (gridX / Math.max(1, grid.meta.nx - 1)) * (grid.meta.east - grid.meta.west)
}

function gridPointLat(grid: ExtendedScalarWeatherGrid, gridY: number): number {
  return grid.meta.north - (gridY / Math.max(1, grid.meta.ny - 1)) * (grid.meta.north - grid.meta.south)
}

function gridCellLon(grid: ExtendedScalarWeatherGrid, gridX: number, phase: number): number {
  const step = (grid.meta.east - grid.meta.west) / Math.max(1, grid.meta.nx - 1)
  return gridPointLon(grid, gridX) + (phase - 0.5) * step * 0.9
}

function gridCellLat(grid: ExtendedScalarWeatherGrid, gridY: number, phase: number): number {
  const step = (grid.meta.north - grid.meta.south) / Math.max(1, grid.meta.ny - 1)
  return gridPointLat(grid, gridY) + (phase - 0.5) * step * 0.9
}

function deterministicPhase(index: number, value: number): number {
  const mixed = Math.sin(index * 12.9898 + value * 78.233) * 43758.5453
  return mixed - Math.floor(mixed)
}

function smoothIntensity(value: number, start: number, end: number): number {
  const t = Math.min(1, Math.max(0, (value - start) / Math.max(0.0001, end - start)))
  return t * t * (3 - 2 * t)
}
