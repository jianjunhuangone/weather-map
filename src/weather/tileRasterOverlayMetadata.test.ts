import { afterEach, describe, expect, it } from 'vitest'
import type { RasterOverlayMeta } from '../types/weather'
import {
  normalizeTileRasterOverlayConfig,
  resolveTileRasterOverlayConfig,
  type TileRasterOverlayRegistry,
} from './tileRasterOverlayMetadata'

describe('tile raster overlay metadata adapter', () => {
  afterEach(() => {
    delete (globalThis as Record<string, unknown>).__MAP_CLOUD_TILE_OVERLAYS__
    delete (globalThis as Record<string, unknown>).__MAP_CLOUD_RASTER_OVERLAYS__
  })

  it('normalizes RasterOverlayMeta into MapLibre raster config', () => {
    const meta: RasterOverlayMeta = {
      id: 'radar',
      kind: 'raster',
      provider: 'RainViewer',
      label: 'Radar',
      urlTemplate: 'https://tiles.example.test/radar/{time}/{z}/{x}/{y}.png',
      activeTime: '2026-08-11T00:00:00Z',
      attribution: 'Radar tiles',
      opacity: 0.72,
      tileSize: 256,
      minZoom: 2,
      maxZoom: 9,
    }

    expect(normalizeTileRasterOverlayConfig('radar', meta)).toEqual({
      tiles: ['https://tiles.example.test/radar/2026-08-11T00:00:00Z/{z}/{x}/{y}.png'],
      attribution: 'Radar tiles',
      opacity: 0.72,
      tileSize: 256,
      minzoom: 2,
      maxzoom: 9,
    })
  })

  it('normalizes satellite metadata to seam-safe WebMercator bounds and native zoom limits', () => {
    const meta: RasterOverlayMeta = {
      id: 'satellite',
      kind: 'raster',
      provider: 'NASA GIBS WMTS EPSG:3857',
      label: 'Satellite seamless mosaic',
      urlTemplate:
        'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_NextGeneration/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg',
      attribution: 'NASA Global Imagery Browse Services (GIBS)',
      opacity: 0.78,
      tileSize: 256,
      minZoom: 0,
      maxZoom: 8,
      tileScheme: 'wmts-rest',
      bounds: [-180, -85.051129, 180, 85.051129],
    }

    expect(normalizeTileRasterOverlayConfig('satellite', meta)).toEqual({
      tiles: [
        'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_NextGeneration/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg',
      ],
      attribution: 'NASA Global Imagery Browse Services (GIBS)',
      opacity: 0.78,
      tileSize: 256,
      minzoom: 0,
      maxzoom: 8,
      bounds: [-180, -85.051129, 180, 85.051129],
    })
  })

  it('resolves injected tile overlay config without coupling WeatherMap to providers', () => {
    const registry: TileRasterOverlayRegistry = {
      satellite: {
        tiles: ['https://tiles.example.test/satellite/{z}/{x}/{y}.jpg'],
        opacity: 0.6,
      },
    }

    ;(globalThis as Record<string, unknown>).__MAP_CLOUD_TILE_OVERLAYS__ = registry

    expect(resolveTileRasterOverlayConfig('satellite')).toEqual({
      tiles: ['https://tiles.example.test/satellite/{z}/{x}/{y}.jpg'],
      tileSize: 256,
      maxzoom: 8,
      bounds: [-180, -85.051129, 180, 85.051129],
      opacity: 0.6,
    })
    expect(resolveTileRasterOverlayConfig('wind')).toBeNull()
  })

  it('normalizes risky daily GIBS swath satellite metadata to seamless WebMercator BlueMarble tiles', () => {
    const meta: RasterOverlayMeta = {
      id: 'satellite',
      kind: 'raster',
      provider: 'NASA GIBS WMTS EPSG:3857',
      label: 'Satellite',
      urlTemplate:
        'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/2026-08-10/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg',
      attribution: 'NASA Global Imagery Browse Services (GIBS)',
      opacity: 0.68,
      tileSize: 256,
      minZoom: 0,
      maxZoom: 9,
      tileScheme: 'wmts-rest',
      bounds: [-180, -85.051129, 180, 85.051129],
    }

    expect(normalizeTileRasterOverlayConfig('satellite', meta)).toEqual({
      tiles: [
        'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_NextGeneration/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg',
      ],
      tileSize: 256,
      minzoom: 0,
      maxzoom: 8,
      bounds: [-180, -85.051129, 180, 85.051129],
      attribution: 'NASA Global Imagery Browse Services (GIBS); seamless BlueMarble fallback',
      opacity: 0.68,
    })
  })

  it('falls back near-realtime satellite configs with visible seam or gap risk to BlueMarble without changing radar', () => {
    const meta: RasterOverlayMeta = {
      id: 'satellite',
      kind: 'raster',
      provider: 'Near realtime satellite',
      label: 'Near realtime clouds',
      urlTemplate: 'https://tiles.example.test/near-realtime/true-color-black-seam/{z}/{x}/{y}.png',
      attribution: 'Near realtime satellite',
      opacity: 0.7,
      tileSize: 256,
      minZoom: 0,
      maxZoom: 9,
      bounds: [-180, -85.051129, 180, 85.051129],
    }

    expect(normalizeTileRasterOverlayConfig('satellite', meta)).toMatchObject({
      tiles: [
        'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_NextGeneration/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg',
      ],
      maxzoom: 8,
      bounds: [-180, -85.051129, 180, 85.051129],
      opacity: 0.7,
    })

    expect(normalizeTileRasterOverlayConfig('radar', { ...meta, id: 'radar' })).toMatchObject({
      tiles: ['https://tiles.example.test/near-realtime/true-color-black-seam/{z}/{x}/{y}.png'],
    })
  })

  it('allows provider-approved near-real-time GIBS WebMercator swath metadata while keeping bounds stable', () => {
    const meta: RasterOverlayMeta = {
      id: 'satellite',
      kind: 'raster',
      provider: 'NASA GIBS WMTS EPSG:3857',
      label: 'Satellite near-real-time true color',
      urlTemplate:
        'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/2026-08-10/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg',
      attribution: 'NASA Global Imagery Browse Services (GIBS); near-real-time swath risk accepted',
      opacity: 0.78,
      tileSize: 256,
      minZoom: 0,
      maxZoom: 9,
      tileScheme: 'wmts-rest',
      bounds: [-180, -85.051129, 180, 85.051129],
      dateStrategy: 'near-real-time-daily-webmercator-swath-with-seamless-provider-fallback',
      quality: {
        providerApproved: true,
        swathRiskAccepted: true,
        sourceMode: 'near-real-time',
        fallbackLayerId: 'BlueMarble_NextGeneration',
      },
    }

    expect(normalizeTileRasterOverlayConfig('satellite', meta)).toEqual({
      tiles: [
        'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/2026-08-10/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg',
      ],
      tileSize: 256,
      minzoom: 0,
      maxzoom: 9,
      bounds: [-180, -85.051129, 180, 85.051129],
      attribution: 'NASA Global Imagery Browse Services (GIBS); near-real-time swath risk accepted',
      opacity: 0.78,
      quality: {
        providerApproved: true,
        swathRiskAccepted: true,
        sourceMode: 'near-real-time',
        fallbackLayerId: 'BlueMarble_NextGeneration',
      },
    })
  })

  it('keeps attribution-only near-real-time swath metadata on the BlueMarble fallback', () => {
    const meta: RasterOverlayMeta = {
      id: 'satellite',
      kind: 'raster',
      provider: 'NASA GIBS WMTS EPSG:3857',
      label: 'Satellite near-real-time true color',
      urlTemplate:
        'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/2026-08-10/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg',
      attribution: 'NASA Global Imagery Browse Services (GIBS); near-real-time swath risk accepted',
      opacity: 0.78,
      tileSize: 256,
      minZoom: 0,
      maxZoom: 9,
      tileScheme: 'wmts-rest',
      bounds: [-180, -85.051129, 180, 85.051129],
      dateStrategy: 'near-real-time-daily-webmercator-swath-with-seamless-provider-fallback',
    }

    expect(normalizeTileRasterOverlayConfig('satellite', meta)).toMatchObject({
      tiles: [
        'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_NextGeneration/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg',
      ],
      maxzoom: 8,
      bounds: [-180, -85.051129, 180, 85.051129],
      opacity: 0.78,
    })
  })

  it('leaves radar metadata untouched while applying satellite-only seam protection', () => {
    const radarMeta: RasterOverlayMeta = {
      id: 'radar',
      kind: 'raster',
      provider: 'RainViewer',
      label: 'Radar',
      urlTemplate: 'https://tilecache.rainviewer.com/v2/radar/1700000600/512/{z}/{x}/{y}/2/1_1.png',
      tileSize: 512,
      tileScheme: 'xyz',
      bounds: [-180, -85.051129, 180, 85.051129],
    }

    expect(normalizeTileRasterOverlayConfig('radar', radarMeta)).toMatchObject({
      tiles: ['https://tilecache.rainviewer.com/v2/radar/1700000600/512/{z}/{x}/{y}/2/1_1.png'],
      tileSize: 512,
      scheme: 'xyz',
    })
  })

  it('treats unavailable or mismatched metadata as missing config', () => {
    const unavailableMeta: RasterOverlayMeta = {
      id: 'radar',
      kind: 'raster',
      provider: 'RainViewer',
      label: 'Radar',
      urlTemplate: 'https://tiles.example.test/radar/{z}/{x}/{y}.png',
      available: false,
    }

    expect(normalizeTileRasterOverlayConfig('radar', unavailableMeta)).toBeNull()
    expect(normalizeTileRasterOverlayConfig('satellite', unavailableMeta)).toBeNull()
  })
})
