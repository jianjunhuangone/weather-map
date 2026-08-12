/// <reference types="node" />

import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { WeatherGrid, WeatherVariable } from '../types/weather'
import { validateWeatherGrid } from '../api/gridValidation'

const scopes = ['cn_jiangxi_nanchang', 'cn_fujian_fuzhou', 'jp_kanto_tokyo', 'global']
const variables: WeatherVariable[] = ['wind', 'temperature', 'rain', 'clouds', 'pressure']
const variableRanges: Record<WeatherVariable, [number, number]> = {
  wind: [-150, 150],
  temperature: [-120, 80],
  rain: [0, 1000],
  clouds: [0, 100],
  pressure: [800, 1200],
}

describe('static fallback data coverage', () => {
  it('covers every P0 variable for each bundled region and global fallback', () => {
    for (const scope of scopes) {
      for (const variable of variables) {
        const file = join(
          process.cwd(),
          'public',
          'weather-data',
          'fallback',
          scope,
          'gfs',
          variable,
          'surface',
          'latest.json',
        )

        expect(existsSync(file), `${scope}/${variable} fallback is missing`).toBe(true)

        const grid = JSON.parse(readFileSync(file, 'utf8')) as WeatherGrid
        const request = {
          regionKey: scope,
          model: 'gfs',
          variable,
          level: 'surface',
          forecastTime: grid.meta.forecastTime,
        } as const

        const validation = scope === 'global' ? validateWeatherGrid(grid, request) : validateWeatherGrid(grid)
        expect(validation, `${scope}/${variable} fallback is invalid`).toEqual({ ok: true })
        expectGridValuesToBeUsable(grid, variable, `${scope}/${variable}`)
        if (scope === 'global' && variable === 'rain' && 'data' in grid) {
          expect(Math.max(...grid.data), 'global/rain fallback needs a visible rain hotspot').toBeGreaterThanOrEqual(1)
          expect(grid.data.filter((value) => value > 0.1).length, 'global/rain fallback is too sparse').toBeGreaterThanOrEqual(3)
        }
        if (scope === 'global' && variable === 'temperature' && 'data' in grid) {
          expect(grid.data.some((value) => value < 0), 'global/temperature fallback needs a cold bucket').toBe(true)
          expect(
            grid.data.some((value) => value >= 0 && value < 20),
            'global/temperature fallback needs a mild bucket',
          ).toBe(true)
          expect(grid.data.some((value) => value >= 20), 'global/temperature fallback needs a warm bucket').toBe(true)
        }
      }
    }
  })
})

function expectGridValuesToBeUsable(grid: WeatherGrid, variable: WeatherVariable, label: string): void {
  const values = 'data' in grid ? grid.data : [...grid.u, ...grid.v]
  const finiteValues = values.filter(Number.isFinite)
  const [min, max] = variableRanges[variable]

  expect(finiteValues.length, `${label} has no finite data`).toBeGreaterThan(0)
  expect(
    finiteValues.every((value) => value >= min && value <= max),
    `${label} contains out-of-range values`,
  ).toBe(true)
  expect(
    new Set(finiteValues.map((value) => Math.round(value * 1000) / 1000)).size,
    `${label} is a constant field`,
  ).toBeGreaterThan(1)
}
