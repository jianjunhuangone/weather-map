import type { RasterOverlayMeta, RasterOverlayRequest } from '../../types/weather'
import { UnsupportedGridProvider } from './UnsupportedGridProvider'

const NASA_GIBS_NRT_LAYER = 'MODIS_Terra_CorrectedReflectance_TrueColor'
const NASA_GIBS_NRT_TILE_MATRIX_SET = 'GoogleMapsCompatible_Level9'
const NASA_GIBS_SEAMLESS_LAYER = 'BlueMarble_NextGeneration'
const NASA_GIBS_SEAMLESS_TILE_MATRIX_SET = 'GoogleMapsCompatible_Level8'
const NASA_GIBS_DOCUMENTATION_URL = 'https://nasa-gibs.github.io/gibs-api-docs/access-basics/'
const NASA_GIBS_SOURCE_URL = 'https://gibs.earthdata.nasa.gov/'
const NASA_GIBS_ATTRIBUTION = 'NASA Global Imagery Browse Services (GIBS)'
const SATELLITE_PROVIDER_MODE: SatelliteSourceMode = 'nrt'

type SatelliteSourceMode = 'nrt' | 'seamless'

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
      if (SATELLITE_PROVIDER_MODE === 'seamless') return createSeamlessSatelliteMeta('code-level-provider-fallback')
      return createNearRealTimeSatelliteMeta(normalizeDate(request.date) ?? latestStableNrtDate())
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

function createNearRealTimeSatelliteMeta(date: string): RasterOverlayMeta {
  const now = new Date().toISOString()
  return {
    id: 'satellite',
    kind: 'raster',
    provider: 'NASA GIBS WMTS EPSG:3857',
    label: 'Satellite near-real-time true color',
    urlTemplate:
      `${NASA_GIBS_SOURCE_URL}wmts/epsg3857/best/${NASA_GIBS_NRT_LAYER}/default/${date}/` +
      `${NASA_GIBS_NRT_TILE_MATRIX_SET}/{z}/{y}/{x}.jpg`,
    available: true,
    sourceLabel: 'NASA GIBS near-real-time MODIS true color WMTS; swath risk accepted; BlueMarble provider fallback available',
    sourceUrl: NASA_GIBS_SOURCE_URL,
    documentationUrl: NASA_GIBS_DOCUMENTATION_URL,
    attribution: `${NASA_GIBS_ATTRIBUTION}; near-real-time swath risk accepted`,
    opacity: 0.78,
    tileSize: 256,
    minZoom: 0,
    maxZoom: 9,
    tileScheme: 'wmts-rest',
    bounds: [-180, -85.051129, 180, 85.051129],
    date,
    dateStrategy: 'near-real-time-daily-webmercator-swath-with-seamless-provider-fallback',
    quality: {
      providerApproved: true,
      swathRiskAccepted: true,
      sourceMode: 'near-real-time',
      fallbackLayerId: NASA_GIBS_SEAMLESS_LAYER,
    },
    createdAt: now,
    expiresAt: endOfUtcDayIso(),
    dataSource: 'raster-api',
    isSynthetic: false,
  }
}

function createSeamlessSatelliteMeta(dateStrategyReason: string): RasterOverlayMeta {
  const now = new Date().toISOString()
  return {
    id: 'satellite',
    kind: 'raster',
    provider: 'NASA GIBS WMTS EPSG:3857',
    label: 'Satellite seamless mosaic',
    urlTemplate:
      `${NASA_GIBS_SOURCE_URL}wmts/epsg3857/best/${NASA_GIBS_SEAMLESS_LAYER}/default/` +
      `${NASA_GIBS_SEAMLESS_TILE_MATRIX_SET}/{z}/{y}/{x}.jpeg`,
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
    dateStrategy: `static-seamless-webmercator-mosaic:${dateStrategyReason}`,
    quality: {
      providerApproved: true,
      swathRiskAccepted: false,
      sourceMode: 'seamless-fallback',
    },
    createdAt: now,
    expiresAt: endOfUtcDayIso(),
    dataSource: 'raster-api',
    isSynthetic: false,
  }
}

function latestStableNrtDate(): string {
  const date = new Date()
  date.setUTCDate(date.getUTCDate() - 1)
  return date.toISOString().slice(0, 10)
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
