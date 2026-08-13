import type { RasterOverlayMeta } from '../types/weather'
import {
  isRasterWeatherLayer,
  type RasterWeatherLayer,
  type TileRasterOverlayConfig,
} from './tileRasterOverlayController'

export type TileRasterOverlayRegistry = Partial<
  Record<RasterWeatherLayer, TileRasterOverlayConfig | RasterOverlayMeta | null | undefined>
>

const TILE_OVERLAY_GLOBAL_KEYS = ['__MAP_CLOUD_TILE_OVERLAYS__', '__MAP_CLOUD_RASTER_OVERLAYS__'] as const
const WEB_MERCATOR_BOUNDS: [number, number, number, number] = [-180, -85.051129, 180, 85.051129]
const SEAMLESS_SATELLITE_TILE =
  'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_NextGeneration/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg'
const SEAMLESS_SATELLITE_ATTRIBUTION = 'NASA Global Imagery Browse Services (GIBS) BlueMarble Next Generation'

export function resolveTileRasterOverlayConfig(layer: unknown): TileRasterOverlayConfig | null {
  if (!isRasterWeatherLayer(layer)) return null

  for (const key of TILE_OVERLAY_GLOBAL_KEYS) {
    const registry = (globalThis as Record<string, unknown>)[key] as TileRasterOverlayRegistry | undefined
    const value = registry?.[layer]
    const config = normalizeTileRasterOverlayConfig(layer, value)
    if (config) return config
  }

  return null
}

export function resolveTileRasterOverlayConfigFromMeta(
  layer: unknown,
  value: TileRasterOverlayConfig | RasterOverlayMeta | null | undefined,
): TileRasterOverlayConfig | null {
  if (!isRasterWeatherLayer(layer)) return null
  return normalizeTileRasterOverlayConfig(layer, value)
}

export function normalizeTileRasterOverlayConfig(
  layer: RasterWeatherLayer,
  value: TileRasterOverlayConfig | RasterOverlayMeta | null | undefined,
): TileRasterOverlayConfig | null {
  if (!value) return null

  if (isRasterOverlayMeta(value)) {
    if (value.id !== layer || value.available === false || !value.urlTemplate) return null

    return cleanConfig(layer, {
      tiles: [resolveTimeTemplate(value.urlTemplate, value.activeTime)],
      tileSize: value.tileSize,
      minzoom: value.minZoom,
      maxzoom: value.maxZoom,
      bounds: value.bounds,
      scheme: value.tileScheme === 'xyz' ? 'xyz' : undefined,
      attribution: value.attribution ?? value.sourceLabel,
      opacity: value.opacity,
      quality: value.quality,
    })
  }

  return cleanConfig(layer, value)
}

function cleanConfig(layer: RasterWeatherLayer, config: TileRasterOverlayConfig): TileRasterOverlayConfig | null {
  const normalizedConfig = layer === 'satellite' ? normalizeSatelliteConfig(config) : config
  const tiles = normalizedConfig.tiles.filter((tile) => tile.trim().length > 0)
  if (tiles.length === 0) return null

  const clean: TileRasterOverlayConfig = {
    tiles,
    tileSize: normalizedConfig.tileSize ?? 256,
  }

  if (normalizedConfig.minzoom !== undefined) clean.minzoom = normalizedConfig.minzoom
  if (normalizedConfig.maxzoom !== undefined) clean.maxzoom = normalizedConfig.maxzoom
  if (normalizedConfig.bounds !== undefined) clean.bounds = normalizedConfig.bounds
  if (normalizedConfig.scheme !== undefined) clean.scheme = normalizedConfig.scheme
  if (normalizedConfig.attribution !== undefined) clean.attribution = normalizedConfig.attribution
  if (normalizedConfig.opacity !== undefined) clean.opacity = normalizedConfig.opacity
  if (normalizedConfig.quality !== undefined) clean.quality = normalizedConfig.quality

  return clean
}

function normalizeSatelliteConfig(config: TileRasterOverlayConfig): TileRasterOverlayConfig {
  if (!hasSwathSatelliteRisk(config)) {
    return {
      ...config,
      bounds: config.bounds ?? WEB_MERCATOR_BOUNDS,
      tileSize: config.tileSize ?? 256,
      maxzoom: config.maxzoom ?? 8,
    }
  }

  return seamlessSatelliteConfig(config.opacity, config.attribution)
}

function seamlessSatelliteConfig(opacity?: number, attribution?: string): TileRasterOverlayConfig {
  return {
    tiles: [SEAMLESS_SATELLITE_TILE],
    tileSize: 256,
    minzoom: 0,
    maxzoom: 8,
    bounds: WEB_MERCATOR_BOUNDS,
    attribution: attribution?.includes('NASA') ? `${attribution}; seamless BlueMarble fallback` : SEAMLESS_SATELLITE_ATTRIBUTION,
    opacity: opacity ?? 0.82,
  }
}

function hasSwathSatelliteRisk(config: TileRasterOverlayConfig): boolean {
  if (hasVisibleTileDefectRisk(config)) return true
  if (hasProviderApprovedNrtSwath(config)) return false
  return config.tiles.some((tile) => /CorrectedReflectance|MODIS_|VIIRS_|GOES|swath|near.?real.?time|realtime|true.?color/i.test(tile))
}

function hasVisibleTileDefectRisk(config: TileRasterOverlayConfig): boolean {
  return config.tiles.some((tile) => /black.?seam|dark.?seam|transparent.?gap|tile.?gap|jagged/i.test(tile))
}

function hasProviderApprovedNrtSwath(config: TileRasterOverlayConfig): boolean {
  if (
    !config.quality?.providerApproved ||
    !config.quality.swathRiskAccepted ||
    config.quality.sourceMode !== 'near-real-time'
  ) {
    return false
  }
  return config.tiles.every((tile) => /gibs\.earthdata\.nasa\.gov\/wmts\/epsg3857\/best\/.+GoogleMapsCompatible/i.test(tile))
}

function isRasterOverlayMeta(value: TileRasterOverlayConfig | RasterOverlayMeta): value is RasterOverlayMeta {
  return 'kind' in value && value.kind === 'raster' && 'urlTemplate' in value
}

function resolveTimeTemplate(urlTemplate: string, activeTime: string | undefined): string {
  if (!activeTime) return urlTemplate
  return urlTemplate.replaceAll('{time}', activeTime).replaceAll('{t}', activeTime)
}
