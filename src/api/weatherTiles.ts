import type {
  ScalarWeatherGrid,
  WeatherGrid,
  WeatherGridMeta,
  WeatherTileDescriptor,
  WeatherTileManifest,
  WindGrid,
} from '../types/weather'

export type { WeatherTileDescriptor, WeatherTileManifest } from '../types/weather'

const TILE_MERGE_STRATEGY = 'dedupe-first-valid' as const

export interface WeatherTileMergeResult {
  grid: WeatherGrid
  manifest: WeatherTileManifest
  diagnostics: {
    mergeStrategy: typeof TILE_MERGE_STRATEGY
    tileCount: number
    duplicatePoints: number
    noDataPoints: number
  }
}

const COORDINATE_PRECISION = 6

export function createWeatherTileManifest(input: WeatherTileManifest): WeatherTileManifest {
  return input
}

export function mergeWeatherGridTiles(tiles: WeatherGrid[], manifest: WeatherTileManifest): WeatherTileMergeResult {
  if (!tiles.length) throw new Error('Cannot merge an empty weather tile set')
  validateManifestMatchesTiles(tiles, manifest)

  const coordinates = collectCoordinates(tiles)
  const base = tiles[0].meta
  const meta: WeatherGridMeta = {
    ...base,
    provider: `${base.provider} merged weather tiles`,
    nx: coordinates.lons.length,
    ny: coordinates.lats.length,
    west: coordinates.lons[0],
    east: coordinates.lons.at(-1) ?? coordinates.lons[0],
    north: coordinates.lats[0],
    south: coordinates.lats.at(-1) ?? coordinates.lats[0],
    resolution: estimateResolution(coordinates.lons, coordinates.lats),
    createdAt: minIso(tiles.map((tile) => tile.meta.createdAt)) ?? base.createdAt,
    expiresAt: minIso(tiles.map((tile) => tile.meta.expiresAt)) ?? base.expiresAt,
  }
  const size = meta.nx * meta.ny
  const duplicateCounter = { count: 0 }

  if (isWindGrid(tiles[0])) {
    const u = Array<number>(size).fill(meta.noData)
    const v = Array<number>(size).fill(meta.noData)
    for (const tile of tiles) {
      if (!isWindGrid(tile)) throw new Error('Cannot merge mixed scalar and wind weather tiles')
      writeWindTile(tile, coordinates, u, v, duplicateCounter)
    }
    return createResult({ meta, u, v }, manifest, duplicateCounter.count)
  }

  const data = Array<number>(size).fill(meta.noData)
  for (const tile of tiles) {
    if (isWindGrid(tile)) throw new Error('Cannot merge mixed scalar and wind weather tiles')
    writeScalarTile(tile, coordinates, data, duplicateCounter)
  }
  return createResult({ meta, data }, manifest, duplicateCounter.count)
}

function validateManifestMatchesTiles(tiles: WeatherGrid[], manifest: WeatherTileManifest): void {
  if (tiles.length !== manifest.tiles.length) {
    throw new Error(`Weather tile manifest count mismatch: ${manifest.tiles.length} entries for ${tiles.length} grids`)
  }

  for (let index = 0; index < tiles.length; index += 1) {
    const tile = tiles[index]
    const manifestTile = manifest.tiles[index]
    const { meta } = tile
    if (meta.model !== manifest.model || meta.variable !== manifest.variable || meta.level !== manifest.level) {
      throw new Error(`Weather tile ${describeTile(manifestTile)} identity does not match manifest`)
    }
    if (Date.parse(meta.forecastTime) !== Date.parse(manifest.forecastTime)) {
      throw new Error(`Weather tile ${describeTile(manifestTile)} forecastTime does not match manifest`)
    }
    if (meta.nx !== manifest.tileSize || meta.ny !== manifest.tileSize) {
      throw new Error(`Weather tile ${describeTile(manifestTile)} shape does not match manifest`)
    }
    assertTileBoundsMatchMeta(meta, manifestTile)
  }
}

function assertTileBoundsMatchMeta(meta: WeatherGridMeta, tile: WeatherTileDescriptor): void {
  if (meta.west !== tile.west || meta.east !== tile.east || meta.south !== tile.south || meta.north !== tile.north) {
    throw new Error(`Weather tile ${describeTile(tile)} bbox does not match grid meta`)
  }
}

function describeTile(tile: WeatherTileDescriptor): string {
  return tile.path ?? `${tile.z}/${tile.x}/${tile.y}`
}

function collectCoordinates(tiles: WeatherGrid[]): { lons: number[]; lats: number[]; lonIndex: Map<string, number>; latIndex: Map<string, number> } {
  const lonSet = new Set<string>()
  const latSet = new Set<string>()
  for (const tile of tiles) {
    for (const lon of axis(tile.meta.west, tile.meta.east, tile.meta.nx)) lonSet.add(coordKey(lon))
    for (const lat of axis(tile.meta.north, tile.meta.south, tile.meta.ny)) latSet.add(coordKey(lat))
  }

  const lons = [...lonSet].map(Number).sort((a, b) => a - b)
  const lats = [...latSet].map(Number).sort((a, b) => b - a)
  return {
    lons,
    lats,
    lonIndex: new Map(lons.map((lon, index) => [coordKey(lon), index])),
    latIndex: new Map(lats.map((lat, index) => [coordKey(lat), index])),
  }
}

function writeScalarTile(
  tile: ScalarWeatherGrid,
  coordinates: ReturnType<typeof collectCoordinates>,
  data: number[],
  duplicates: { count: number },
): void {
  writeTile(tile.meta, (sourceIndex, targetIndex) => {
    const value = tile.data[sourceIndex]
    if (!Number.isFinite(value) || value === tile.meta.noData) return
    if (data[targetIndex] !== tile.meta.noData) {
      duplicates.count += 1
      return
    }
    data[targetIndex] = value
  }, coordinates)
}

function writeWindTile(
  tile: WindGrid,
  coordinates: ReturnType<typeof collectCoordinates>,
  u: number[],
  v: number[],
  duplicates: { count: number },
): void {
  writeTile(tile.meta, (sourceIndex, targetIndex) => {
    const sourceU = tile.u[sourceIndex]
    const sourceV = tile.v[sourceIndex]
    if (!Number.isFinite(sourceU) || !Number.isFinite(sourceV) || sourceU === tile.meta.noData || sourceV === tile.meta.noData) return
    if (u[targetIndex] !== tile.meta.noData || v[targetIndex] !== tile.meta.noData) {
      duplicates.count += 1
      return
    }
    u[targetIndex] = sourceU
    v[targetIndex] = sourceV
  }, coordinates)
}

function writeTile(
  meta: WeatherGridMeta,
  writeValue: (sourceIndex: number, targetIndex: number) => void,
  coordinates: ReturnType<typeof collectCoordinates>,
): void {
  const tileLons = axis(meta.west, meta.east, meta.nx)
  const tileLats = axis(meta.north, meta.south, meta.ny)
  for (let y = 0; y < meta.ny; y += 1) {
    for (let x = 0; x < meta.nx; x += 1) {
      const targetX = coordinates.lonIndex.get(coordKey(tileLons[x]))
      const targetY = coordinates.latIndex.get(coordKey(tileLats[y]))
      if (targetX === undefined || targetY === undefined) continue
      writeValue(y * meta.nx + x, targetY * coordinates.lons.length + targetX)
    }
  }
}

function createResult(grid: WeatherGrid, manifest: WeatherTileManifest, duplicatePoints: number): WeatherTileMergeResult {
  return {
    grid,
    manifest,
    diagnostics: {
      mergeStrategy: TILE_MERGE_STRATEGY,
      tileCount: manifest.tiles.length,
      duplicatePoints,
      noDataPoints: countNoData(grid),
    },
  }
}

function countNoData(grid: WeatherGrid): number {
  if (isWindGrid(grid)) return grid.u.filter((value, index) => value === grid.meta.noData || grid.v[index] === grid.meta.noData).length
  return grid.data.filter((value) => value === grid.meta.noData).length
}

function axis(start: number, end: number, count: number): number[] {
  if (count <= 1) return [roundCoordinate(start)]
  return Array.from({ length: count }, (_value, index) => roundCoordinate(start + ((end - start) * index) / (count - 1)))
}

function coordKey(value: number): string {
  return roundCoordinate(value).toFixed(COORDINATE_PRECISION)
}

function roundCoordinate(value: number): number {
  return Number(value.toFixed(COORDINATE_PRECISION))
}

function estimateResolution(lons: number[], lats: number[]): number {
  const lonResolution = lons.length > 1 ? Math.abs(lons[1] - lons[0]) : 0
  const latResolution = lats.length > 1 ? Math.abs(lats[0] - lats[1]) : 0
  return Math.max(lonResolution, latResolution)
}

function minIso(values: string[]): string | undefined {
  const valid = values.filter((value) => Number.isFinite(Date.parse(value)))
  if (!valid.length) return undefined
  return valid.sort((a, b) => Date.parse(a) - Date.parse(b))[0]
}

function isWindGrid(grid: WeatherGrid): grid is WindGrid {
  return 'u' in grid && 'v' in grid
}
