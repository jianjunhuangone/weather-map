import type { RasterOverlayMeta, RasterOverlayRequest, RasterOverlayTime } from '../../types/weather'
import { fetchJson } from './http'
import { UnsupportedGridProvider } from './UnsupportedGridProvider'

interface RainViewerWeatherMapsResponse {
  version?: string
  generated?: number
  host?: string
  radar?: {
    past?: RainViewerFrame[]
    nowcast?: RainViewerFrame[]
  }
}

interface RainViewerFrame {
  time: number
  path: string
}

const RAINVIEWER_API_URL = 'https://api.rainviewer.com/public/weather-maps.json'
const RAINVIEWER_ATTRIBUTION = 'Weather data by RainViewer'

export class RainViewerProvider extends UnsupportedGridProvider {
  constructor() {
    super({
      id: 'rainviewer',
      label: 'RainViewer Radar',
      dataFamily: 'radar',
      documentationUrl: 'https://www.rainviewer.com/api.html',
      publicDataRoot: RAINVIEWER_API_URL,
      requiredParser: 'image-tile',
      supportedVariables: ['rain'],
    })
  }

  async getRasterOverlay(request: RasterOverlayRequest = { id: 'radar' }): Promise<RasterOverlayMeta> {
    if (request.signal?.aborted) return unavailableRadarMeta('request aborted')

    try {
      const response = await fetchJson<RainViewerWeatherMapsResponse>(RAINVIEWER_API_URL, {
        signal: request.signal,
        timeoutMs: 6000,
        retries: 1,
      })
      return createRadarMeta(response)
    } catch (error) {
      return unavailableRadarMeta(error instanceof Error ? error.message : 'RainViewer radar metadata unavailable')
    }
  }
}

function createRadarMeta(response: RainViewerWeatherMapsResponse): RasterOverlayMeta {
  const host = response.host
  const pastFrames = sanitizeFrames(response.radar?.past)
  const nowcastFrames = sanitizeFrames(response.radar?.nowcast)
  const activeFrame = pastFrames.at(-1) ?? nowcastFrames.at(-1)

  if (!host || !activeFrame) {
    return unavailableRadarMeta('RainViewer weather-maps.json did not include a usable radar frame')
  }

  const generatedAt = response.generated ? new Date(response.generated * 1000).toISOString() : new Date().toISOString()
  return {
    id: 'radar',
    kind: 'raster',
    provider: 'RainViewer Public Weather Maps API',
    label: 'Radar',
    urlTemplate: `${host}${activeFrame.path}/512/{z}/{x}/{y}/2/1_1.png`,
    available: true,
    sourceLabel: 'RainViewer no-key public radar',
    sourceUrl: 'https://www.rainviewer.com/',
    documentationUrl: 'https://www.rainviewer.com/api/weather-maps-api.html',
    attribution: `${RAINVIEWER_ATTRIBUTION} (rainviewer.com)`,
    opacity: 0.68,
    tileSize: 512,
    minZoom: 0,
    maxZoom: 7,
    tileScheme: 'xyz',
    bounds: [-180, -85.051129, 180, 85.051129],
    times: createFrameTimes([...pastFrames, ...nowcastFrames]),
    activeTime: frameTime(activeFrame),
    createdAt: generatedAt,
    expiresAt: new Date(Date.parse(generatedAt) + 5 * 60 * 1000).toISOString(),
    dataSource: 'raster-api',
    isSynthetic: false,
  }
}

function sanitizeFrames(frames: RainViewerFrame[] | undefined): RainViewerFrame[] {
  return (frames ?? [])
    .filter((frame) => Number.isFinite(frame.time) && typeof frame.path === 'string' && frame.path.startsWith('/'))
    .sort((a, b) => a.time - b.time)
}

function createFrameTimes(frames: RainViewerFrame[]): RasterOverlayTime[] {
  const seen = new Set<number>()
  return frames
    .filter((frame) => {
      if (seen.has(frame.time)) return false
      seen.add(frame.time)
      return true
    })
    .map((frame) => ({
      time: frameTime(frame),
      label: 'RainViewer radar frame',
    }))
}

function frameTime(frame: RainViewerFrame): string {
  return new Date(frame.time * 1000).toISOString()
}

function unavailableRadarMeta(reason: string): RasterOverlayMeta {
  const now = new Date().toISOString()
  return {
    id: 'radar',
    kind: 'raster',
    provider: 'RainViewer Public Weather Maps API',
    label: 'Radar unavailable',
    urlTemplate: '',
    available: false,
    sourceLabel: 'RainViewer no-key public radar',
    sourceUrl: 'https://www.rainviewer.com/',
    documentationUrl: 'https://www.rainviewer.com/api/weather-maps-api.html',
    attribution: `${RAINVIEWER_ATTRIBUTION} (rainviewer.com)`,
    opacity: 0,
    tileSize: 512,
    minZoom: 0,
    maxZoom: 7,
    tileScheme: 'xyz',
    bounds: [-180, -85.051129, 180, 85.051129],
    createdAt: now,
    expiresAt: new Date(Date.parse(now) + 5 * 60 * 1000).toISOString(),
    dataSource: 'unavailable',
    isSynthetic: false,
    errorReason: reason,
  }
}
