import type { WeatherGrid, WeatherGridMeta, WeatherRequest } from '../types/weather'
import { compactForecastTime } from '../utils/dataKey'
import { validateWeatherGrid } from '../api/gridValidation'

const BASE_URL = `${import.meta.env.BASE_URL}weather-data`

export class StaticJsonStorage {
  async readRegionFallback(request: WeatherRequest): Promise<WeatherGrid | null> {
    return this.readFallbackScope(request.regionKey, request)
  }

  async readGlobalFallback(request: WeatherRequest): Promise<WeatherGrid | null> {
    return this.readFallbackScope('global', request)
  }

  private async readFallbackScope(scope: string, request: WeatherRequest): Promise<WeatherGrid | null> {
    for (const path of createFallbackCandidates(scope, request)) {
      const grid = await this.fetchGrid(path, request)
      if (grid) return grid
    }

    return null
  }

  private async fetchGrid(path: string, request: WeatherRequest): Promise<WeatherGrid | null> {
    try {
      const response = await fetch(path, { cache: 'no-cache' })
      if (!response.ok) return null

      const grid = normalizeStaticGrid((await response.json()) as WeatherGrid, request)
      return validateWeatherGrid(grid, request).ok ? grid : null
    } catch {
      return null
    }
  }
}

function createFallbackCandidates(scope: string, request: WeatherRequest): string[] {
  const forecastTime = compactForecastTime(request.forecastTime)
  const models = unique([request.model, 'gfs'])
  const levels = unique([request.level, 'surface'])

  return models.flatMap((model) =>
    levels.flatMap((level) => [
      `${BASE_URL}/fallback/${scope}/${model}/${request.variable}/${level}/${forecastTime}.json`,
      `${BASE_URL}/fallback/${scope}/${model}/${request.variable}/${level}/latest.json`,
      `${BASE_URL}/fallback/${scope}/${model}/${request.variable}/${level}/_latest.json`,
    ]),
  )
}

function normalizeStaticGrid(grid: WeatherGrid, request: WeatherRequest): WeatherGrid {
  const meta: WeatherGridMeta = {
    ...grid.meta,
    schemaVersion: '1.0',
    regionKey: request.regionKey,
    provider: grid.meta.provider || 'StaticFallback',
    model: request.model,
    variable: request.variable,
    level: request.level,
    forecastTime: request.forecastTime,
    run: grid.meta.run || request.forecastTime,
    createdAt: grid.meta.createdAt || new Date().toISOString(),
    expiresAt: grid.meta.expiresAt || '2099-01-01T00:00:00Z',
    dataSource: 'static-fallback',
    isSynthetic: false,
  }

  if ('u' in grid && 'v' in grid) return { meta, u: grid.u, v: grid.v }
  return { meta, data: grid.data }
}

function unique<T>(values: T[]): T[] {
  return [...new Set(values)]
}
