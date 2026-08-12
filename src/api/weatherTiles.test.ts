import { describe, expect, it } from 'vitest'
import type { GridRequest, WeatherGrid, WeatherGridMeta, WeatherTileManifest } from '../types/weather'
import { createWeatherTileManifest, mergeWeatherGridTiles } from './weatherTiles'

const request: GridRequest = {
  regionKey: 'tile-merge-test',
  model: 'gfs',
  variable: 'temperature',
  level: 'surface',
  forecastTime: '2026-08-11T00:00:00.000Z',
}

describe('weather tile merge architecture', () => {
  it('merges adjacent scalar JSON tiles and deduplicates overlapping boundaries', () => {
    const west = scalarTile({ id: 'west', west: 0, east: 1, data: [1, 2, 3, 4] })
    const east = scalarTile({ id: 'east', west: 1, east: 2, data: [20, 5, 40, 7] })
    const manifest = createWeatherTileManifest({
      key: 'temperature-tile-merge-test',
      regionKey: 'tile-region',
      model: request.model,
      variable: 'temperature',
      level: request.level,
      forecastTime: request.forecastTime,
      unit: 'C',
      west: 0,
      east: 2,
      south: 0,
      north: 1,
      tileSize: 2,
      resolution: 1,
      createdAt: '2026-08-11T00:00:00.000Z',
      expiresAt: '2026-08-11T01:00:00.000Z',
      dataSource: 'static-fallback',
      tiles: [
        manifestEntry('west', west),
        manifestEntry('east', east),
      ],
    })

    const result = mergeWeatherGridTiles([west, east], manifest)

    expect(result.grid.meta).toMatchObject({
      provider: 'west merged weather tiles',
      variable: 'temperature',
      nx: 3,
      ny: 2,
      west: 0,
      east: 2,
      north: 1,
      south: 0,
      resolution: 1,
    })
    expect('data' in result.grid).toBe(true)
    if (!('data' in result.grid)) throw new Error('Expected scalar grid')
    expect(result.grid.data).toEqual([1, 2, 5, 3, 4, 7])
    expect(result.diagnostics).toEqual({
      mergeStrategy: 'dedupe-first-valid',
      tileCount: 2,
      duplicatePoints: 2,
      noDataPoints: 0,
    })
  })

  it('merges adjacent wind JSON tiles using the same coordinate grid', () => {
    const west = windTile({ id: 'wind-west', west: -1, east: 0, u: [1, 2, 3, 4], v: [10, 20, 30, 40] })
    const east = windTile({ id: 'wind-east', west: 0, east: 1, u: [200, 5, 400, 7], v: [2000, 50, 4000, 70] })
    const manifest = createWeatherTileManifest({
      key: 'wind-tile-merge-test',
      regionKey: 'tile-region',
      model: request.model,
      variable: 'wind',
      level: request.level,
      forecastTime: request.forecastTime,
      unit: 'm/s',
      west: -1,
      east: 1,
      south: 0,
      north: 1,
      tileSize: 2,
      resolution: 1,
      createdAt: '2026-08-11T00:00:00.000Z',
      expiresAt: '2026-08-11T01:00:00.000Z',
      dataSource: 'static-fallback',
      tiles: [
        manifestEntry('wind-west', west),
        manifestEntry('wind-east', east),
      ],
    })

    const result = mergeWeatherGridTiles([west, east], manifest)

    expect(result.grid.meta).toMatchObject({
      variable: 'wind',
      nx: 3,
      ny: 2,
      west: -1,
      east: 1,
    })
    expect('u' in result.grid && 'v' in result.grid).toBe(true)
    if (!('u' in result.grid && 'v' in result.grid)) throw new Error('Expected wind grid')
    expect(result.grid.u).toEqual([1, 2, 5, 3, 4, 7])
    expect(result.grid.v).toEqual([10, 20, 50, 30, 40, 70])
    expect(result.diagnostics.duplicatePoints).toBe(2)
  })

  it('rejects tile manifests whose identity does not match the grid tiles', () => {
    const tile = scalarTile({ id: 'west', west: 0, east: 1, data: [1, 2, 3, 4] })
    const manifest = createWeatherTileManifest({
      key: 'temperature-tile-identity-test',
      regionKey: 'tile-region',
      model: 'ecmwf',
      variable: 'temperature',
      level: request.level,
      forecastTime: request.forecastTime,
      unit: 'C',
      west: 0,
      east: 1,
      south: 0,
      north: 1,
      tileSize: 2,
      resolution: 1,
      createdAt: '2026-08-11T00:00:00.000Z',
      expiresAt: '2026-08-11T01:00:00.000Z',
      dataSource: 'static-fallback',
      tiles: [manifestEntry('west', tile)],
    })

    expect(() => mergeWeatherGridTiles([tile], manifest)).toThrow('identity does not match manifest')
  })

  it('rejects empty tile input before attempting a merge', () => {
    const manifest = manifestFor('empty-input-test', 'temperature', [])

    expect(() => mergeWeatherGridTiles([], manifest)).toThrow('Cannot merge an empty weather tile set')
  })

  it('rejects tile count and shape mismatches explicitly', () => {
    const tile = scalarTile({ id: 'west', west: 0, east: 1, data: [1, 2, 3, 4] })
    const manifest = manifestFor('count-mismatch-test', 'temperature', [
      manifestEntry('west', tile),
      { ...manifestEntry('east', tile), x: 1, path: '/weather-data/tiles/east.json' },
    ])

    expect(() => mergeWeatherGridTiles([tile], manifest)).toThrow('manifest count mismatch')

    const shapeManifest = { ...manifestFor('shape-mismatch-test', 'temperature', [manifestEntry('west', tile)]), tileSize: 3 }
    expect(() => mergeWeatherGridTiles([tile], shapeManifest)).toThrow('shape does not match manifest')
  })

  it('rejects mixed scalar and wind tile sets', () => {
    const scalar: WeatherGrid = {
      meta: meta('scalar', 'wind', 0, 1),
      data: [1, 2, 3, 4],
    }
    const wind = windTile({ id: 'wind', west: 1, east: 2, u: [5, 6, 7, 8], v: [50, 60, 70, 80] })
    const manifest = manifestFor('mixed-kind-test', 'wind', [
      manifestEntry('scalar', scalar),
      manifestEntry('wind', wind),
    ], { west: 0, east: 2 })

    expect(() => mergeWeatherGridTiles([scalar, wind], manifest)).toThrow('Cannot merge mixed scalar and wind weather tiles')
  })
})

function scalarTile(input: { id: string; west: number; east: number; data: number[] }): WeatherGrid {
  return {
    meta: meta(input.id, 'temperature', input.west, input.east),
    data: input.data,
  }
}

function windTile(input: { id: string; west: number; east: number; u: number[]; v: number[] }): WeatherGrid {
  return {
    meta: meta(input.id, 'wind', input.west, input.east),
    u: input.u,
    v: input.v,
  }
}

function meta(provider: string, variable: WeatherGridMeta['variable'], west: number, east: number): WeatherGridMeta {
  return {
    schemaVersion: '1.0',
    regionKey: 'tile-region',
    provider,
    model: request.model,
    variable,
    level: request.level,
    run: '2026-08-11T00:00:00.000Z',
    forecastTime: request.forecastTime,
    unit: variable === 'wind' ? 'm/s' : 'C',
    nx: 2,
    ny: 2,
    west,
    east,
    south: 0,
    north: 1,
    resolution: 1,
    createdAt: '2026-08-11T00:00:00.000Z',
    expiresAt: '2026-08-11T01:00:00.000Z',
    noData: -9999,
    dataSource: 'static-fallback',
    isSynthetic: false,
  }
}

function manifestEntry(id: string, grid: WeatherGrid) {
  return {
    x: id.includes('east') || id === 'wind' ? 1 : 0,
    y: 0,
    z: 0,
    west: grid.meta.west,
    east: grid.meta.east,
    south: grid.meta.south,
    north: grid.meta.north,
    path: `/weather-data/tiles/${id}.json`,
    noData: grid.meta.noData,
  }
}

function manifestFor(
  key: string,
  variable: WeatherGridMeta['variable'],
  tiles: WeatherTileManifest['tiles'],
  bounds: Partial<Pick<WeatherTileManifest, 'west' | 'east' | 'south' | 'north'>> = {},
): WeatherTileManifest {
  return createWeatherTileManifest({
    key,
    regionKey: 'tile-region',
    model: request.model,
    variable,
    level: request.level,
    forecastTime: request.forecastTime,
    unit: variable === 'wind' ? 'm/s' : 'C',
    west: bounds.west ?? 0,
    east: bounds.east ?? 1,
    south: bounds.south ?? 0,
    north: bounds.north ?? 1,
    tileSize: 2,
    resolution: 1,
    createdAt: '2026-08-11T00:00:00.000Z',
    expiresAt: '2026-08-11T01:00:00.000Z',
    dataSource: 'static-fallback',
    tiles,
  })
}
