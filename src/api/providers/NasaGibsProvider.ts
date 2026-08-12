import type { RasterOverlayMeta, RasterOverlayRequest } from '../../types/weather'
import { UnsupportedGridProvider } from './UnsupportedGridProvider'

const NASA_GIBS_LAYER = 'BlueMarble_NextGeneration'
const NASA_GIBS_TILE_MATRIX_SET = 'GoogleMapsCompatible_Level8'
const NASA_GIBS_DOCUMENTATION_URL = 'https://nasa-gibs.github.io/gibs-api-docs/access-basics/'
const NASA_GIBS_SOURCE_URL = 'https://gibs.earthdata.nasa.gov/'
const NASA_GIBS_ATTRIBUTION = 'NASA Global Imagery Browse Services (GIBS)'

export class NasaGibsProvider extends UnsupportedGridProvider {
  constructor() {
    super({
      id: 'nasa-gibs',
      label: 'NASA GIBS',
      dataFamily: 'satellite',
      documentationUrl: 'https://nasa-gibs.github.io/gibs-api-docs/',
      publicDataRoot: 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/',
      requiredParser: 'image-tile',
      supportedVariables: ['clouds'],
    })
  }

  async getRasterOverlay(request: RasterOverlayRequest = { id: 'satellite' }): Promise<RasterOverlayMeta> {
    if (request.signal?.aborted) return unavailableSatelliteMeta('request aborted')

    try {
      if (request.date) normalizeDate(request.date)
      return {
        id: 'satellite',
        kind: 'raster',
        provider: 'NASA GIBS WMTS EPSG:3857',
        label: 'Satellite seamless mosaic',
        urlTemplate:
          `${NASA_GIBS_SOURCE_URL}wmts/epsg3857/best/${NASA_GIBS_LAYER}/default/` +
          `${NASA_GIBS_TILE_MATRIX_SET}/{z}/{y}/{x}.jpeg`,
        available: true,
        sourceLabel: 'NASA GIBS public WMTS no-key seamless satellite mosaic',
        sourceUrl: NASA_GIBS_SOURCE_URL,
        documentationUrl: NASA_GIBS_DOCUMENTATION_URL,
        attribution: NASA_GIBS_ATTRIBUTION,
        opacity: 0.78,
        tileSize: 256,
        minZoom: 0,
        maxZoom: 8,
        tileScheme: 'wmts-rest',
        bounds: [-180, -85.051129, 180, 85.051129],
        dateStrategy: 'static-seamless-webmercator-mosaic',
        createdAt: new Date().toISOString(),
        expiresAt: endOfUtcDayIso(),
        dataSource: 'raster-api',
        isSynthetic: false,
      }
    } catch (error) {
      return unavailableSatelliteMeta(error instanceof Error ? error.message : 'NASA GIBS satellite metadata unavailable')
    }
  }
}

function normalizeDate(value: string | undefined): string | undefined {
  if (!value) return undefined
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) throw new Error(`Invalid NASA GIBS date: ${value}`)
  return value
}

function endOfUtcDayIso(): string {
  const date = new Date()
  date.setUTCHours(23, 59, 59, 999)
  return date.toISOString()
}

function unavailableSatelliteMeta(reason: string): RasterOverlayMeta {
  const now = new Date().toISOString()
  return {
    id: 'satellite',
    kind: 'raster',
    provider: 'NASA GIBS WMTS EPSG:3857',
    label: 'Satellite unavailable',
    urlTemplate: '',
    available: false,
    sourceLabel: 'NASA GIBS public WMTS no-key seamless satellite mosaic',
    sourceUrl: NASA_GIBS_SOURCE_URL,
    documentationUrl: NASA_GIBS_DOCUMENTATION_URL,
    attribution: NASA_GIBS_ATTRIBUTION,
    opacity: 0,
    tileSize: 256,
    minZoom: 0,
    maxZoom: 8,
    tileScheme: 'wmts-rest',
    bounds: [-180, -85.051129, 180, 85.051129],
    createdAt: now,
    expiresAt: endOfUtcDayIso(),
    dataSource: 'unavailable',
    isSynthetic: false,
    errorReason: reason,
  }
}
