import { afterEach, describe, expect, it, vi } from 'vitest'
import { WeatherDataManager } from './WeatherDataManager'
import { NasaGibsProvider } from './providers/NasaGibsProvider'
import { RainViewerProvider } from './providers/RainViewerProvider'

describe('raster overlay public providers', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('returns the latest RainViewer past radar frame as a no-key XYZ tile template', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL) => {
        expect(String(url)).toBe('https://api.rainviewer.com/public/weather-maps.json')
        return jsonResponse({
          version: '2.0',
          generated: 1700000000,
          host: 'https://tilecache.rainviewer.com',
          radar: {
            past: [
              { time: 1700000000, path: '/v2/radar/1700000000' },
              { time: 1700000600, path: '/v2/radar/1700000600' },
            ],
            nowcast: [{ time: 1700001200, path: '/v2/radar/1700001200' }],
          },
        })
      }),
    )

    const meta = await WeatherDataManager.getRasterOverlay({ id: 'radar' })

    expect(meta.available).toBe(true)
    expect(meta.id).toBe('radar')
    expect(meta.provider).toBe('RainViewer Public Weather Maps API')
    expect(meta.urlTemplate).toBe('https://tilecache.rainviewer.com/v2/radar/1700000600/512/{z}/{x}/{y}/2/1_1.png')
    expect(meta.activeTime).toBe('2023-11-14T22:23:20.000Z')
    expect(meta.times).toHaveLength(3)
    expect(meta.attribution).toContain('RainViewer')
    expect(meta.sourceLabel).toContain('no-key')
    expect(meta.dataSource).toBe('raster-api')
    expect(meta.isSynthetic).toBe(false)
    expect(meta.maxZoom).toBe(7)
  })

  it('falls back to a graceful unavailable radar meta when RainViewer metadata fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse({}, false, 503)),
    )

    const meta = await new RainViewerProvider().getRasterOverlay({ id: 'radar' })

    expect(meta.available).toBe(false)
    expect(meta.urlTemplate).toBe('')
    expect(meta.dataSource).toBe('unavailable')
    expect(meta.errorReason).toContain('HTTP 503')
    expect(meta.attribution).toContain('RainViewer')
  })

  it('returns a NASA GIBS EPSG:3857 near-real-time true color WMTS template for satellite overlay', async () => {
    const meta = await WeatherDataManager.getRasterOverlay({
      id: 'satellite',
      date: '2026-08-10',
    })

    expect(meta.available).toBe(true)
    expect(meta.id).toBe('satellite')
    expect(meta.provider).toBe('NASA GIBS WMTS EPSG:3857')
    expect(meta.label).toBe('Satellite near-real-time true color')
    expect(meta.urlTemplate).toBe(
      'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/2026-08-10/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg',
    )
    expect(meta.urlTemplate).not.toContain('epsg4326')
    expect(meta.tileScheme).toBe('wmts-rest')
    expect(meta.bounds).toEqual([-180, -85.051129, 180, 85.051129])
    expect(meta.sourceLabel).toContain('near-real-time')
    expect(meta.sourceLabel).toContain('swath risk accepted')
    expect(meta.sourceLabel).toContain('BlueMarble provider fallback')
    expect(meta.attribution).toContain('NASA Global Imagery Browse Services')
    expect(meta.attribution).toContain('swath risk accepted')
    expect(meta.dataSource).toBe('raster-api')
    expect(meta.isSynthetic).toBe(false)
    expect(meta.minZoom).toBe(0)
    expect(meta.maxZoom).toBe(9)
    expect(meta.dateStrategy).toBe('near-real-time-daily-webmercator-swath-with-seamless-provider-fallback')
    expect(meta.quality).toEqual({
      providerApproved: true,
      swathRiskAccepted: true,
      sourceMode: 'near-real-time',
      fallbackLayerId: 'BlueMarble_NextGeneration',
    })
  })

  it('marks invalid NASA GIBS dates as unavailable instead of throwing into UI', async () => {
    const meta = await new NasaGibsProvider().getRasterOverlay({
      id: 'satellite',
      date: '20260810',
    })

    expect(meta.available).toBe(false)
    expect(meta.urlTemplate).toBe('')
    expect(meta.dataSource).toBe('unavailable')
    expect(meta.errorReason).toContain('Invalid NASA GIBS date')
    expect(meta.attribution).toContain('NASA Global Imagery Browse Services')
  })
})

function jsonResponse(body: unknown, ok = true, status = ok ? 200 : 500): Response {
  return {
    ok,
    status,
    json: async () => body,
  } as Response
}
