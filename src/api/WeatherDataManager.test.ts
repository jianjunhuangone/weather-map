import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ForecastModel, GridRequest, WeatherGrid, WeatherVariable } from '../types/weather'
import { RegionRepository } from '../region/RegionRepository'
import { resetReverseGeocodeCacheForTests } from './providers/NominatimReverseGeocoder'
import { SyntheticGridProvider } from './providers/SyntheticGridProvider'
import { validateWeatherGrid } from './gridValidation'
import { WeatherDataManager } from './WeatherDataManager'
import { describeWeatherCodeZh } from './weatherLabels'

const baseRequest: GridRequest = {
  regionKey: 'cn_jiangxi_nanchang',
  model: 'gfs',
  variable: 'wind',
  level: 'surface',
  forecastTime: '2026-08-08T00:00:00.000Z',
}

const OPEN_METEO_GRID_NX = 31
const OPEN_METEO_GRID_NY = 16
const JIAMUSI_POINT = { lat: 46.411, lon: 130.801 }

const regions = [
  {
    regionKey: 'cn_jiangxi_nanchang',
    name: 'Nanchang',
    country: 'CN',
    province: 'Jiangxi',
    bbox: [115.27, 28.1, 116.58, 29.11],
    lat: 28.682,
    lon: 115.858,
  },
]

describe('WeatherDataManager interaction contract', () => {
  afterEach(() => {
    WeatherDataManager.resetForTests()
    RegionRepository.resetForTests()
    resetReverseGeocodeCacheForTests()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('returns grid data without shaping point weather for a default layer load', async () => {
    const fetchSpy = vi.fn(async (url: string | URL) => {
      const href = String(url)
      if (href.includes('regions.json')) return jsonResponse(regions)
      if (href.includes('api.open-meteo.com')) return jsonResponse(createOpenMeteoGridResponses(countRequestedCoordinates(href)))
      return jsonResponse({}, false, 404)
    })
    vi.stubGlobal('navigator', {})
    vi.stubGlobal('fetch', fetchSpy)

    const grid = await WeatherDataManager.getWeatherData(baseRequest)

    expect(fetchSpy.mock.calls.some(([url]) => String(url).includes('nominatim.openstreetmap.org'))).toBe(false)
    expect(grid.meta.variable).toBe('wind')
    expect(grid.meta.provider).toContain('Open-Meteo-backed MVP Forecast Grid')
    expect(grid.meta.provider).toContain('not official NOAA GFS ingest')
    expect(grid.meta.dataSource).toBe('forecast-api')
    expect(grid.meta.isSynthetic).toBe(false)
    expect(grid.meta.west).toBeLessThanOrEqual(-180)
    expect(grid.meta.east).toBeGreaterThanOrEqual(180)
    expect(grid.meta.south).toBeLessThanOrEqual(-85)
    expect(grid.meta.north).toBeGreaterThanOrEqual(85)
    expect('u' in grid && 'v' in grid).toBe(true)
    expect('temperature' in grid).toBe(false)
    expect('windSpeed' in grid).toBe(false)
  })

  it.each([
    ['temperature', 'C', -120, 80],
    ['rain', 'mm', 0, 1000],
    ['clouds', '%', 0, 100],
    ['pressure', 'hPa', 800, 1200],
  ] as const)('returns real Open-Meteo scalar grid for %s with quality metadata', async (variable, unit, min, max) => {
    const request: GridRequest = {
      ...baseRequest,
      variable,
      forecastTime: '2026-08-08T00:00:00.000Z',
    }
    const fetchSpy = vi.fn(async (url: string | URL) => {
      const href = String(url)
      if (href.includes('regions.json')) return jsonResponse(regions)
      if (href.includes('api.open-meteo.com')) return jsonResponse(createOpenMeteoGridResponses(countRequestedCoordinates(href)))
      return jsonResponse({}, false, 404)
    })
    vi.stubGlobal('navigator', {})
    vi.stubGlobal('fetch', fetchSpy)

    const grid = await WeatherDataManager.getWeatherData(request)

    expect('data' in grid).toBe(true)
    if (!('data' in grid)) throw new Error('Expected scalar grid')
    expect(validateWeatherGrid(grid, request).ok).toBe(true)
    expect(grid.meta.provider).toContain('Open-Meteo-backed MVP Forecast Grid')
    expect(grid.meta.provider).toContain('not official NOAA GFS ingest')
    expect(grid.meta.variable).toBe(variable)
    expect(grid.meta.unit).toBe(unit)
    expect(grid.meta.forecastTime).toBe(request.forecastTime)
    expect(grid.meta.dataSource).toBe('forecast-api')
    expect(grid.meta.isSynthetic).toBe(false)
    expect(grid.meta.west).toBe(-180)
    expect(grid.meta.east).toBe(180)
    expect(grid.meta.south).toBe(-85)
    expect(grid.meta.north).toBe(85)
    expect(grid.meta.nx).toBe(OPEN_METEO_GRID_NX)
    expect(grid.meta.ny).toBe(OPEN_METEO_GRID_NY)
    expect(grid.data).toHaveLength(grid.meta.nx * grid.meta.ny)
    expect(grid.data.every((value) => Number.isFinite(value) && value >= min && value <= max)).toBe(true)
    expect(new Set(grid.data.map((value) => Math.round(value * 1000) / 1000)).size).toBeGreaterThan(1)
    expect(fetchSpy.mock.calls.some(([url]) => String(url).includes('api.open-meteo.com'))).toBe(true)
  })

  it('routes waves grid requests to Open-Meteo Marine and returns real scalar wave_height metadata', async () => {
    const request = {
      ...baseRequest,
      variable: 'waves',
      forecastTime: '2026-08-11T00:30:00.000Z',
    } as GridRequest
    const fetchSpy = vi.fn(async (url: string | URL) => {
      const href = String(url)
      if (href.includes('marine-api.open-meteo.com')) return jsonResponse(createMarineGridResponses(countRequestedCoordinates(href)))
      return jsonResponse({}, false, 404)
    })
    vi.stubGlobal('navigator', {})
    vi.stubGlobal('fetch', fetchSpy)

    const grid = await WeatherDataManager.getWeatherData(request)

    expect('data' in grid).toBe(true)
    if (!('data' in grid)) throw new Error('Expected scalar grid')
    expect(validateWeatherGrid(grid, request).ok).toBe(true)
    expect(grid.meta.provider).toBe('Open-Meteo Marine Wave Forecast')
    expect(grid.meta.variable).toBe('waves')
    expect(grid.meta.unit).toBe('m')
    expect(grid.meta.dataSource).toBe('forecast-api')
    expect(grid.meta.isSynthetic).toBe(false)
    expect(grid.meta.west).toBe(-180)
    expect(grid.meta.east).toBe(180)
    expect(grid.meta.south).toBe(-85)
    expect(grid.meta.north).toBe(85)
    expect(grid.data.some((value) => value === grid.meta.noData)).toBe(true)
    expect(grid.data.some((value) => value > 0)).toBe(true)
    expect(fetchSpy.mock.calls.some(([url]) => String(url).includes('marine-api.open-meteo.com'))).toBe(true)
    expect(fetchSpy.mock.calls.some(([url]) => String(url).includes('api.open-meteo.com/v1/forecast'))).toBe(false)
  })

  it('does not call Open-Meteo Marine for non-waves weather variables', async () => {
    const request: GridRequest = {
      ...baseRequest,
      variable: 'temperature',
    }
    const fetchSpy = vi.fn(async (url: string | URL) => {
      const href = String(url)
      if (href.includes('api.open-meteo.com')) return jsonResponse(createOpenMeteoGridResponses(countRequestedCoordinates(href)))
      return jsonResponse({}, false, 404)
    })
    vi.stubGlobal('navigator', {})
    vi.stubGlobal('fetch', fetchSpy)

    const grid = await WeatherDataManager.getWeatherData(request)

    expect(grid.meta.variable).toBe('temperature')
    expect(fetchSpy.mock.calls.some(([url]) => String(url).includes('marine-api.open-meteo.com'))).toBe(false)
  })

  it('returns an unavailable all-noData waves grid when Marine API and static JSON are unavailable', async () => {
    const request = {
      ...baseRequest,
      variable: 'waves',
      forecastTime: '2026-08-11T03:00:00.000Z',
    } as GridRequest
    vi.stubGlobal('navigator', {})
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({}, false, 503)))

    const grid = await WeatherDataManager.getWeatherData(request)

    expect('data' in grid).toBe(true)
    if (!('data' in grid)) throw new Error('Expected scalar grid')
    expect(grid.meta.provider).toBe('Open-Meteo Marine Wave Forecast unavailable')
    expect(grid.meta.variable).toBe('waves')
    expect(grid.meta.unit).toBe('m')
    expect(grid.meta.dataSource).toBe('unavailable')
    expect(grid.meta.isSynthetic).toBe(false)
    expect(grid.data).toHaveLength(grid.meta.nx * grid.meta.ny)
    expect(grid.data.every((value) => value === grid.meta.noData)).toBe(true)
    expect(validateWeatherGrid(grid, request).ok).toBe(true)
  })

  it('falls back to a visible static global ocean waves grid when Marine API is unavailable', async () => {
    const request = {
      ...baseRequest,
      variable: 'waves',
      forecastTime: '2026-08-11T03:00:00.000Z',
    } as GridRequest
    const staticWaves = createStaticWavesFallback(request)
    vi.stubGlobal('navigator', {})
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL) => {
        const href = String(url)
        if (href.includes('marine-api.open-meteo.com')) return jsonResponse({}, false, 503)
        if (href.includes('/fallback/global/gfs/waves/surface/latest.json')) return jsonResponse(staticWaves)
        return jsonResponse({}, false, 404)
      }),
    )

    const grid = await WeatherDataManager.getWeatherData(request)

    expect('data' in grid).toBe(true)
    if (!('data' in grid)) throw new Error('Expected scalar grid')
    expect(grid.meta.provider).toBe('GlobalStaticMarineWaveFallback')
    expect(grid.meta.variable).toBe('waves')
    expect(grid.meta.unit).toBe('m')
    expect(grid.meta.dataSource).toBe('static-fallback')
    expect(grid.meta.isSynthetic).toBe(false)
    expect(sampleScalarGridForTest(grid, 18, 132)).toBeGreaterThan(0)
    expect(sampleScalarGridForTest(grid, -40, 156)).toBeGreaterThan(0)
    expect(sampleScalarGridForTest(grid, 0, 78)).toBeGreaterThan(0)
    expect(sampleWavesGridForTest(grid, 15, 102)).toBeNull()
    expect(sampleWavesGridForTest(grid, -2, 118)).toBeNull()
    expect(sampleWavesGridForTest(grid, -25, 133)).toBeNull()
    expect(sampleWavesGridForTest(grid, 18, 132)).toBeGreaterThan(0)
    expect(sampleWavesGridForTest(grid, -40, 156)).toBeGreaterThan(0)
    expect(sampleWavesGridForTest(grid, 0, 78)).toBeGreaterThan(0)
    expect(validateWeatherGrid(grid, request).ok).toBe(true)
  })

  it.each([
    ['gfs', 'not official NOAA GFS ingest'],
    ['ecmwf', 'not official ECMWF ingest'],
    ['cma', 'not official CMA ingest'],
  ] as const)('labels %s model grids as Open-Meteo-backed MVP adapters', async (model, sourceCopy) => {
    const request: GridRequest = {
      ...baseRequest,
      model,
      variable: 'temperature',
    }
    vi.stubGlobal('navigator', {})
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL) => {
        const href = String(url)
        if (href.includes('api.open-meteo.com')) return jsonResponse(createOpenMeteoGridResponses(countRequestedCoordinates(href)))
        return jsonResponse({}, false, 404)
      }),
    )

    const grid = await WeatherDataManager.getWeatherData(request)

    expect(grid.meta.model).toBe(model)
    expect(grid.meta.provider).toContain('Open-Meteo-backed MVP Forecast Grid')
    expect(grid.meta.provider).toContain(sourceCopy)
    expect(grid.meta.dataSource).toBe('forecast-api')
    expect(grid.meta.isSynthetic).toBe(false)
  })

  it('linearly interpolates Open-Meteo hourly scalar grids between adjacent forecast hours', async () => {
    const request: GridRequest = {
      ...baseRequest,
      variable: 'temperature',
      forecastTime: '2026-08-08T01:30:00.000Z',
    }
    vi.stubGlobal('navigator', {})
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL) => {
        const href = String(url)
        if (href.includes('api.open-meteo.com')) return jsonResponse(createInterpolatedOpenMeteoGridResponses(countRequestedCoordinates(href)))
        return jsonResponse({}, false, 404)
      }),
    )

    const grid = await WeatherDataManager.getWeatherData(request)

    expect('data' in grid).toBe(true)
    if (!('data' in grid)) throw new Error('Expected scalar grid')
    expect(grid.data[0]).toBeCloseTo(5)
    expect(grid.data[1]).toBeCloseTo(6)
    expect(grid.meta.forecastTime).toBe(request.forecastTime)
    expect(grid.meta.provider).toContain('Open-Meteo-backed MVP Forecast Grid')
  })

  it('returns a global real temperature grid with cold, mild, and warm buckets even for an active regional key', async () => {
    const request: GridRequest = {
      ...baseRequest,
      variable: 'temperature',
      forecastTime: '2026-08-08T00:00:00.000Z',
    }
    vi.stubGlobal('navigator', {})
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL) => {
        const href = String(url)
        if (href.includes('api.open-meteo.com')) return jsonResponse(createOpenMeteoGridResponses(countRequestedCoordinates(href)))
        return jsonResponse({}, false, 404)
      }),
    )

    const grid = await WeatherDataManager.getWeatherData(request)

    expect('data' in grid).toBe(true)
    if (!('data' in grid)) throw new Error('Expected scalar grid')
    expect(grid.meta.regionKey).toBe('cn_jiangxi_nanchang')
    expect(grid.meta.west).toBe(-180)
    expect(grid.meta.east).toBe(180)
    expect(grid.meta.south).toBe(-85)
    expect(grid.meta.north).toBe(85)
    expect(grid.meta.dataSource).toBe('forecast-api')
    expect(grid.meta.isSynthetic).toBe(false)
    expect(grid.data.some((value) => value < 0)).toBe(true)
    expect(grid.data.some((value) => value >= 0 && value < 20)).toBe(true)
    expect(grid.data.some((value) => value >= 20)).toBe(true)
  })

  it('rejects constant forecast-api scalar grids so they cannot masquerade as color-field data', () => {
    const request: GridRequest = { ...baseRequest, variable: 'temperature' }
    const grid: WeatherGrid = {
      meta: {
        schemaVersion: '1.0',
        regionKey: request.regionKey,
        provider: 'Open-Meteo Real Forecast Grid',
        model: request.model,
        variable: 'temperature',
        level: request.level,
        run: '2026-08-08T00:00:00.000Z',
        forecastTime: request.forecastTime,
        unit: 'C',
        nx: 2,
        ny: 2,
        west: -180,
        east: 180,
        south: -85,
        north: 85,
        resolution: 30,
        createdAt: '2026-08-08T00:00:00.000Z',
        expiresAt: '2099-01-01T00:00:00.000Z',
        noData: -9999,
        dataSource: 'forecast-api',
        isSynthetic: false,
      },
      data: [22, 22, 22, 22],
    }

    expect(validateWeatherGrid(grid, request)).toEqual({ ok: false, reason: 'invalid scalar series' })
  })

  it('maps Open-Meteo weather codes to Chinese labels', () => {
    expect(describeWeatherCodeZh(0)).toBe('\u6674')
    expect(describeWeatherCodeZh(2)).toBe('\u591a\u4e91')
    expect(describeWeatherCodeZh(3)).toBe('\u9634')
    expect(describeWeatherCodeZh(45)).toBe('\u96fe')
    expect(describeWeatherCodeZh(51)).toBe('\u5c0f\u96e8')
    expect(describeWeatherCodeZh(61)).toBe('\u964d\u96e8')
    expect(describeWeatherCodeZh(71)).toBe('\u964d\u96ea')
    expect(describeWeatherCodeZh(95)).toBe('\u96f7\u9635\u96e8')
    expect(describeWeatherCodeZh(999)).toBe('\u672a\u77e5\u5929\u6c14')
  })

  it('uses a valid OPFS grid before public API or static fallback', async () => {
    const opfsGrid = createWindGrid({ ...baseRequest, forecastTime: '2026-08-08T03:00:00.000Z' }, 'OPFS')
    const directory = createOpfsDirectory(JSON.stringify(opfsGrid))
    const fetchSpy = vi.fn()

    vi.stubGlobal('navigator', {
      storage: {
        getDirectory: vi.fn(async () => directory),
      },
    })
    vi.stubGlobal('fetch', fetchSpy)

    const grid = await WeatherDataManager.getWeatherData({
      ...baseRequest,
      forecastTime: '2026-08-08T03:00:00.000Z',
    })

    expect(grid.meta.provider).toBe('OPFS')
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('rejects stale OPFS grids with local East Asia coverage and refetches global data', async () => {
    const staleOpfsGrid = createWindGrid(baseRequest, 'Open-Meteo Real Forecast Grid', {
      west: 60,
      east: 150,
      south: 0,
      north: 60,
    })
    staleOpfsGrid.meta.dataSource = 'forecast-api'
    staleOpfsGrid.meta.isSynthetic = false
    const directory = createOpfsDirectory(JSON.stringify(staleOpfsGrid))
    const fetchSpy = vi.fn(async (url: string | URL) => {
      const href = String(url)
      if (href.includes('api.open-meteo.com')) return jsonResponse(createOpenMeteoGridResponses(countRequestedCoordinates(href)))
      return jsonResponse({}, false, 404)
    })

    vi.stubGlobal('navigator', {
      storage: {
        getDirectory: vi.fn(async () => directory),
      },
    })
    vi.stubGlobal('fetch', fetchSpy)

    const grid = await WeatherDataManager.getWeatherData(baseRequest)

    expect(grid.meta.provider).toContain('Open-Meteo-backed MVP Forecast Grid')
    expect(grid.meta.dataSource).toBe('forecast-api')
    expect(grid.meta.west).toBe(-180)
    expect(grid.meta.east).toBe(180)
    expect(grid.meta.south).toBe(-85)
    expect(grid.meta.north).toBe(85)
    expect(fetchSpy.mock.calls.some(([url]) => String(url).includes('api.open-meteo.com'))).toBe(true)
  })

  it('falls back to global static JSON first when public providers fail and preserves request identity', async () => {
    const request: GridRequest = {
      ...baseRequest,
      model: 'bad-model' as ForecastModel,
      forecastTime: '2026-08-08T06:00:00.000Z',
    }
    const globalFallback = createWindGrid({ ...baseRequest, forecastTime: '2026-08-08T00:00:00.000Z' }, 'GlobalStaticFallback', {
      west: -180,
      east: 180,
      south: -90,
      north: 90,
    })

    vi.stubGlobal('navigator', {})
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL) => {
        const href = String(url)
        if (href.includes('regions.json')) return jsonResponse(regions)
        if (href.includes('api.open-meteo.com')) return jsonResponse({}, false, 503)
        if (href.includes('/fallback/global/gfs/wind/surface/latest.json')) {
          return jsonResponse(globalFallback)
        }
        return jsonResponse({}, false, 404)
      }),
    )

    const grid = await WeatherDataManager.getWeatherData(request)

    expect(grid.meta.provider).toBe('GlobalStaticFallback')
    expect(grid.meta.regionKey).toBe(request.regionKey)
    expect(grid.meta.model).toBe(request.model)
    expect(grid.meta.level).toBe(request.level)
    expect(grid.meta.dataSource).toBe('static-fallback')
    expect(grid.meta.isSynthetic).toBe(false)
    expect(Date.parse(grid.meta.forecastTime)).toBe(Date.parse(request.forecastTime))
    expect(grid.meta.west).toBe(-180)
    expect(grid.meta.east).toBe(180)
  })

  it('falls back to global static JSON when the region static path misses', async () => {
    const request: GridRequest = {
      ...baseRequest,
      regionKey: 'cn_unknown_click',
      model: 'bad-model' as ForecastModel,
      forecastTime: '2026-08-08T09:00:00.000Z',
    }
    const globalFallback = createWindGrid(baseRequest, 'GlobalStaticFallback', {
      west: -180,
      east: 180,
      south: -90,
      north: 90,
    })

    vi.stubGlobal('navigator', {})
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL) => {
        const href = String(url)
        if (href.includes('/fallback/global/gfs/wind/surface/latest.json')) return jsonResponse(globalFallback)
        return jsonResponse({}, false, 404)
      }),
    )

    const grid = await WeatherDataManager.getWeatherData(request)

    expect(grid.meta.provider).toBe('GlobalStaticFallback')
    expect(grid.meta.regionKey).toBe(request.regionKey)
    expect(grid.meta.dataSource).toBe('static-fallback')
    expect(grid.meta.isSynthetic).toBe(false)
    expect(grid.meta.west).toBe(-180)
    expect(grid.meta.east).toBe(180)
  })

  it('falls back to static JSON when Open-Meteo scalar data is incomplete', async () => {
    const request: GridRequest = {
      ...baseRequest,
      variable: 'pressure',
      forecastTime: '2026-08-08T18:00:00.000Z',
    }
    const regionFallback = createScalarGrid(request, 'RegionStaticFallback', 'hPa', [1001, 1002, 1003, 1004])

    vi.stubGlobal('navigator', {})
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL) => {
        const href = String(url)
        if (href.includes('regions.json')) return jsonResponse(regions)
        if (href.includes('api.open-meteo.com')) {
          return jsonResponse(
            createOpenMeteoGridResponses(96).map((response) => ({
              ...response,
              hourly: {
                ...response.hourly,
                pressure_msl: undefined,
              },
            })),
          )
        }
        if (href.includes('/fallback/global/gfs/pressure/surface/latest.json')) {
          return jsonResponse(regionFallback)
        }
        return jsonResponse({}, false, 404)
      }),
    )

    const grid = await WeatherDataManager.getWeatherData(request)

    expect(grid.meta.provider).toBe('RegionStaticFallback')
    expect(grid.meta.variable).toBe('pressure')
    expect(grid.meta.dataSource).toBe('static-fallback')
    expect(grid.meta.isSynthetic).toBe(false)
    expect('data' in grid && grid.data).toEqual([1001, 1002, 1003, 1004])
  })

  it('does not let a coarse global temperature grid override synthetic point fallback temperature', async () => {
    const request: GridRequest = {
      ...baseRequest,
      variable: 'temperature',
      forecastTime: '2026-08-12T04:25:00.000Z',
    }
    const temperatureGrid = createScalarGrid(request, 'GlobalTemperatureFallback', 'C', [7.3, 7.3, 7.3, 7.3])

    vi.stubGlobal('navigator', {})
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL) => {
        const href = String(url)
        if (href.includes('api.open-meteo.com')) return jsonResponse({}, false, 503)
        if (href.includes('/fallback/global/gfs/temperature/surface/latest.json')) return jsonResponse(temperatureGrid)
        throw new Error('point weather unavailable')
      }),
    )

    const grid = await WeatherDataManager.getWeatherData(request)
    const point = await WeatherDataManager.getPointWeather({
      regionKey: request.regionKey,
      lat: 46.411,
      lon: 130.801,
    })

    expect('data' in grid && grid.data.every((value) => value === 7.3)).toBe(true)
    expect(point.temperature).not.toBe(7.3)
    expect(point.temperature).toBeGreaterThan(20)
    expect(point.dataSource).toBe('synthetic')
    expect(point.isSynthetic).toBe(true)
  })

  it('keeps successful Open-Meteo point current temperature as primary even after a bad temperature grid is cached', async () => {
    const request: GridRequest = {
      ...baseRequest,
      variable: 'temperature',
      forecastTime: '2026-08-12T04:25:00.000Z',
    }
    const temperatureGrid = createScalarGrid(request, 'CoarseGlobalTemperatureFallback', 'C', [7.3, 7.3, 7.3, 7.3])

    vi.stubGlobal('navigator', {})
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL) => {
        const href = String(url)
        if (href.includes('api.open-meteo.com') && href.includes('current=')) return jsonResponse(createJiamusiPointWeatherResponse())
        if (href.includes('api.open-meteo.com')) return jsonResponse({}, false, 503)
        if (href.includes('/fallback/global/gfs/temperature/surface/latest.json')) return jsonResponse(temperatureGrid)
        if (href.includes('nominatim.openstreetmap.org/reverse')) return jsonResponse(createJiamusiReverseGeocodeResponse())
        return jsonResponse({}, false, 404)
      }),
    )

    await WeatherDataManager.getWeatherData(request)
    const point = await WeatherDataManager.getPointWeather({
      regionKey: request.regionKey,
      lat: JIAMUSI_POINT.lat,
      lon: JIAMUSI_POINT.lon,
    })

    expect(point.name).toContain('佳木斯')
    expect(point.temperature).toBe(28.4)
    expect(point.temperature).not.toBe(7.3)
    expect(point.dataSource).toBe('forecast-api')
    expect(point.isSynthetic).toBe(false)
  })

  it('builds a surface temperature grid whose Jiamusi sample follows mocked temperature_2m instead of a cold coarse artifact', async () => {
    const request: GridRequest = {
      ...baseRequest,
      variable: 'temperature',
      forecastTime: '2026-08-12T04:00:00.000Z',
    }
    let requestedGridUrl = ''
    vi.stubGlobal('navigator', {})
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL) => {
        const href = String(url)
        if (href.includes('api.open-meteo.com')) {
          requestedGridUrl = href
          return jsonResponse(createJiamusiTemperatureGridResponses(href))
        }
        return jsonResponse({}, false, 404)
      }),
    )

    const grid = await WeatherDataManager.getWeatherData(request)

    expect('data' in grid).toBe(true)
    if (!('data' in grid)) throw new Error('Expected scalar grid')
    expect(requestedGridUrl).toContain('temperature_2m')
    expect(requestedGridUrl).toContain('latitude=')
    expect(requestedGridUrl).toContain('longitude=')
    expect(grid.meta.nx).toBe(OPEN_METEO_GRID_NX)
    expect(grid.meta.ny).toBe(OPEN_METEO_GRID_NY)
    expect(grid.meta.dataSource).toBe('forecast-api')
    expect(grid.meta.isSynthetic).toBe(false)

    const sampledTemperature = sampleScalarGridForTest(grid, JIAMUSI_POINT.lat, JIAMUSI_POINT.lon)
    expect(sampledTemperature).toBeGreaterThan(25)
    expect(sampledTemperature).toBeLessThan(31)
    expect(sampledTemperature).not.toBeCloseTo(7.3, 1)
  })

  it('marks emergency synthetic fallback when public API and static JSON are unavailable', async () => {
    const request: GridRequest = {
      ...baseRequest,
      model: 'bad-model' as ForecastModel,
      forecastTime: '2026-08-08T15:00:00.000Z',
    }

    vi.stubGlobal('navigator', {})
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse({}, false, 404)),
    )

    const grid = await WeatherDataManager.getWeatherData(request)

    expect(grid.meta.provider).toBe('Emergency Global Demo Grid')
    expect(grid.meta.dataSource).toBe('synthetic')
    expect(grid.meta.isSynthetic).toBe(true)
    expect(grid.meta.west).toBe(-180)
    expect(grid.meta.east).toBe(180)
  })

  it('does not call Open-Meteo after AbortController cancellation and still returns fallback data', async () => {
    const controller = new AbortController()
    controller.abort()
    const request: GridRequest = {
      ...baseRequest,
      model: 'ecmwf',
      forecastTime: '2026-08-08T12:00:00.000Z',
      signal: controller.signal,
    }
    const regionFallback = createWindGrid(baseRequest, 'RegionStaticFallback')
    const fetchMock = vi.fn(async (url: string | URL) => {
      const href = String(url)
      if (href.includes('regions.json')) return jsonResponse(regions)
      if (href.includes('/fallback/cn_jiangxi_nanchang/gfs/wind/surface/latest.json')) return jsonResponse(regionFallback)
      return jsonResponse({}, false, 404)
    })

    vi.stubGlobal('navigator', {})
    vi.stubGlobal('fetch', fetchMock)

    const grid = await WeatherDataManager.getWeatherData(request)

    expect(grid.meta.provider).toBe('RegionStaticFallback')
    expect(grid.meta.dataSource).toBe('static-fallback')
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('api.open-meteo.com'))).toBe(false)
  })

  it('uses the clicked location label and Open-Meteo detail fields for point weather', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL) => {
        const href = String(url)
        if (href.includes('api.open-meteo.com')) {
          return jsonResponse({
            utc_offset_seconds: 28800,
            timezone: 'Asia/Shanghai',
            timezone_abbreviation: 'GMT+8',
            current: {
              time: '2026-08-08T00:00',
              temperature_2m: 26,
              apparent_temperature: 28.5,
              relative_humidity_2m: 58,
              precipitation: 0,
              precipitation_probability: 20,
              rain: 0,
              cloud_cover: 22,
              pressure_msl: 1011,
              surface_pressure: 1009,
              wind_speed_10m: 3.2,
              wind_direction_10m: 90,
              weather_code: 1,
            },
            daily: {
              time: ['2026-08-08'],
              weather_code: [1],
              temperature_2m_max: [31.4],
              temperature_2m_min: [22.2],
              uv_index_max: [7.3],
              sunrise: ['2026-08-08T05:18'],
              sunset: ['2026-08-08T19:24'],
            },
          })
        }
        if (href.includes('nominatim.openstreetmap.org/reverse')) {
          return jsonResponse({
            display_name: 'Forbidden City, Dongcheng District, Beijing, China',
            address: {
              amenity: 'Forbidden City',
              city: 'Beijing',
              country: 'China',
            },
          })
        }
        return jsonResponse({}, false, 404)
      }),
    )

    const point = await WeatherDataManager.getPointWeather({
      regionKey: 'cn_jiangxi_nanchang',
      lat: 39.916,
      lon: 116.397,
    })

    expect(point.regionKey).toBe('cn_jiangxi_nanchang')
    expect(point.name).toBe('北京市 · 中国')
    expect(point.name).not.toBe('Nanchang')
    expect(point.weatherCode).toBe(1)
    expect(point.weatherLabel).toBe('\u591a\u4e91')
    expect(point.temperatureMax).toBe(31.4)
    expect(point.temperatureMin).toBe(22.2)
    expect(point.apparentTemperature).toBe(28.5)
    expect(point.pressure).toBe(1011)
    expect(point.precipitationProbability).toBe(20)
    expect(point.uvIndex).toBe(7.3)
    expect(point.sunrise).toBe('2026-08-08T05:18:00+08:00')
    expect(point.sunset).toBe('2026-08-08T19:24:00+08:00')
    expect(point.forecastAt).toBe('2026-08-08T00:00:00+08:00')
    expect(point.timezone).toBe('Asia/Shanghai')
    expect(point.timezoneAbbreviation).toBe('GMT+8')
    expect(point.utcOffsetSeconds).toBe(28800)
    expect(point.dataSource).toBe('forecast-api')
    expect(point.isSynthetic).toBe(false)
    expect(vi.mocked(fetch).mock.calls.some(([url]) => String(url).includes('nominatim.openstreetmap.org/reverse'))).toBe(false)
    expect(vi.mocked(fetch).mock.calls.some(([url]) => String(url).includes('timezone=auto'))).toBe(true)
  })

  it('falls back to a nearby Chinese place label when reverse geocoding is unavailable', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL) => {
        const href = String(url)
        if (href.includes('api.open-meteo.com')) {
          return jsonResponse({
            utc_offset_seconds: 28800,
            timezone: 'Asia/Shanghai',
            timezone_abbreviation: 'GMT+8',
            current: {
              time: '2026-08-08T00:00',
              temperature_2m: 26,
              apparent_temperature: 27,
              relative_humidity_2m: 60,
              precipitation: 0,
              precipitation_probability: 10,
              rain: 0,
              cloud_cover: 30,
              pressure_msl: 1008,
              wind_speed_10m: 2,
              wind_direction_10m: 90,
              weather_code: 2,
            },
            daily: {
              time: ['2026-08-08'],
              weather_code: [2],
              temperature_2m_max: [31],
              temperature_2m_min: [22],
            },
          })
        }
        if (href.includes('nominatim.openstreetmap.org/reverse')) return jsonResponse({}, false, 503)
        return jsonResponse({}, false, 404)
      }),
    )

    const point = await WeatherDataManager.getPointWeather({
      regionKey: 'cn_jiangxi_nanchang',
      lat: 31.307,
      lon: 109.496,
    })

    expect(point.name).toBe('奉节县 · 重庆市')
    expect(point.name).not.toContain('点击位置')
    expect(point.name).not.toBe('Nanchang')
  })

  it('maps Open-Meteo seven-day daily forecast and simplified hourly trend for point weather', async () => {
    const dailyDates = Array.from({ length: 7 }, (_value, index) => `2026-08-${String(8 + index).padStart(2, '0')}`)
    const hourlyTimes = dailyDates.flatMap((date) =>
      Array.from({ length: 24 }, (_value, hour) => `${date}T${String(hour).padStart(2, '0')}:00`),
    )
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL) => {
        const href = String(url)
        if (href.includes('api.open-meteo.com')) {
          return jsonResponse({
            utc_offset_seconds: 32400,
            timezone: 'Asia/Tokyo',
            timezone_abbreviation: 'GMT+9',
            current: {
              time: '2026-08-08T00:00',
              temperature_2m: 24.5,
              apparent_temperature: 27,
              relative_humidity_2m: 72,
              precipitation: 0,
              precipitation_probability: 10,
              rain: 0,
              cloud_cover: 45,
              pressure_msl: 1009,
              wind_speed_10m: 2.4,
              wind_direction_10m: 180,
              weather_code: 2,
            },
            daily: {
              time: dailyDates,
              weather_code: [2, 61, 3, 0, 51, 80, 1],
              temperature_2m_max: [29, 31, 30, 28, 27, 26, 29],
              temperature_2m_min: [21, 22, 23, 20, 19, 18, 21],
              uv_index_max: [6, 7, 5, 8, 4, 3, 6],
              sunrise: dailyDates.map((date) => `${date}T05:30`),
              sunset: dailyDates.map((date) => `${date}T18:45`),
              precipitation_sum: [0, 4.2, 0, 0, 1.1, 8.4, 0],
              rain_sum: [0, 4.2, 0, 0, 1.1, 8.4, 0],
              precipitation_probability_max: [10, 82, 20, 5, 60, 95, 15],
            },
            hourly: {
              time: hourlyTimes,
              temperature_2m: hourlyTimes.map((_time, index) => 18 + (index % 24) * 0.4),
              precipitation: hourlyTimes.map((_time, index) => (index % 24 === 12 ? 0.7 : 0)),
              precipitation_probability: hourlyTimes.map((_time, index) => (index % 24 === 12 ? 65 : 10)),
              rain: hourlyTimes.map((_time, index) => (index % 24 === 12 ? 0.7 : 0)),
              weather_code: hourlyTimes.map((_time, index) => (index % 24 === 12 ? 61 : 2)),
            },
          })
        }
        if (href.includes('nominatim.openstreetmap.org/reverse')) {
          return jsonResponse({
            display_name: 'Tokyo Station, Chiyoda, Tokyo, Japan',
            address: {
              railway: 'Tokyo Station',
              city: 'Tokyo',
              country: 'Japan',
            },
          })
        }
        return jsonResponse({}, false, 404)
      }),
    )

    const point = await WeatherDataManager.getPointWeather({
      regionKey: 'cn_jiangxi_nanchang',
      lat: 35.681,
      lon: 139.767,
    })

    expect(point.name).toBe('东京 · 日本')
    expect(point.name).not.toBe('Nanchang')
    expect(point.dailyForecast).toHaveLength(7)
    expect(point.dailyForecast?.[1]).toMatchObject({
      date: '2026-08-09',
      weatherCode: 61,
      weatherLabel: '\u964d\u96e8',
      temperatureMax: 31,
      temperatureMin: 22,
      precipitationProbability: 82,
      precipitationAmount: 4.2,
      rainAmount: 4.2,
      hasRain: true,
      timezone: 'Asia/Tokyo',
      timezoneAbbreviation: 'GMT+9',
      utcOffsetSeconds: 32400,
      dataSource: 'forecast-api',
      isSynthetic: false,
    })
    expect(point.dailyForecast?.[0].hasRain).toBe(false)
    expect(point.forecastDays?.[1]).toMatchObject({
      forecastDate: '2026-08-09',
      day: '2026-08-09',
      precipitation: 4.2,
      rain: 4.2,
      timezone: 'Asia/Tokyo',
    })
    expect(point.hourlyTrend).toHaveLength(21)
    expect(point.hourlyTrend?.[1]).toMatchObject({
      time: '2026-08-08T12:00:00+09:00',
      period: 'noon',
      precipitationProbability: 65,
      precipitationAmount: 0.7,
      rainAmount: 0.7,
      weatherLabel: '\u964d\u96e8',
      timezone: 'Asia/Tokyo',
      timezoneAbbreviation: 'GMT+9',
      utcOffsetSeconds: 32400,
      dataSource: 'forecast-api',
      isSynthetic: false,
    })
    expect(vi.mocked(fetch).mock.calls.some(([url]) => String(url).includes('forecast_days=7'))).toBe(true)
    expect(vi.mocked(fetch).mock.calls.some(([url]) => String(url).includes('timezone=auto'))).toBe(true)
  })

  it('marks point forecast trends as synthetic when Open-Meteo daily or hourly fields are missing', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL) => {
        const href = String(url)
        if (href.includes('api.open-meteo.com')) {
          return jsonResponse({
            utc_offset_seconds: 28800,
            timezone: 'Asia/Shanghai',
            timezone_abbreviation: 'GMT+8',
            current: {
              time: '2026-08-08T00:00',
              temperature_2m: 26,
              relative_humidity_2m: 60,
              precipitation: 0,
              cloud_cover: 35,
              pressure_msl: 1010,
              wind_speed_10m: 3,
              wind_direction_10m: 45,
              weather_code: 1,
            },
            daily: {
              time: ['2026-08-08'],
              weather_code: [1],
            },
          })
        }
        return jsonResponse({}, false, 404)
      }),
    )

    const point = await WeatherDataManager.getPointWeather({
      regionKey: 'cn_jiangxi_nanchang',
      lat: 40,
      lon: 116,
    })

    expect(point.dataSource).toBe('forecast-api')
    expect(point.isSynthetic).toBe(false)
    expect(point.dailyForecast).toHaveLength(7)
    expect(point.dailyForecast?.every((day) => day.dataSource === 'synthetic' && day.isSynthetic)).toBe(true)
    expect(point.dailyForecast?.every((day) => day.timezone === 'Asia/Shanghai')).toBe(true)
    expect(point.hourlyTrend).toHaveLength(21)
    expect(point.hourlyTrend?.every((sample) => sample.dataSource === 'synthetic' && sample.isSynthetic)).toBe(true)
    expect(point.hourlyTrend?.[1].time).toBe('2026-08-08T12:00:00+08:00')
  })

  it('returns nearby-place-labelled synthetic point weather when point API fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('network unavailable')
      }),
    )

    const point = await WeatherDataManager.getPointWeather({
      regionKey: 'cn_jiangxi_nanchang',
      lat: 35.676,
      lon: 139.65,
    })

    expect(point.regionKey).toBe('cn_jiangxi_nanchang')
    expect(point.name).toBe('东京 · 日本')
    expect(point.name).not.toBe('Nanchang')
    expect(point.weatherLabel).toBe('\u4f30\u7b97\u5929\u6c14')
    expect(point.dataSource).toBe('synthetic')
    expect(point.isSynthetic).toBe(true)
    expect(point.timezone).toBe('estimated-from-longitude')
    expect(point.timezoneAbbreviation).toBe('estimated')
    expect(point.utcOffsetSeconds).toBe(32400)
    expect(point.dailyForecast?.every((day) => day.dataSource === 'synthetic' && day.isSynthetic)).toBe(true)
    expect(point.hourlyTrend?.[1].time.endsWith('+09:00')).toBe(true)
    expect(point.windSpeed).toBeGreaterThanOrEqual(0)
    expect(point.temperatureMax).toBeGreaterThan(point.temperatureMin ?? -Infinity)
    expect(point.observedAt).toBeTruthy()
  })

  it('returns a Chinese weather label for direct synthetic provider point weather', async () => {
    const provider = new SyntheticGridProvider('synthetic-test', 'Synthetic Test')

    const point = await provider.getPointWeather({
      regionKey: 'cn_jiangxi_nanchang',
      lat: 31.23,
      lon: 121.47,
    })

    expect(point.weatherLabel).toBe('\u5907\u7528\u5929\u6c14')
    expect(point.weatherLabel).not.toMatch(/[A-Za-z]/)
    expect(point.isSynthetic).toBe(true)
    expect(point.timezone).toBe('estimated-from-longitude')
    expect(point.utcOffsetSeconds).toBe(28800)
  })

  it('does not allow the generic synthetic provider to fabricate waves grids', async () => {
    const provider = new SyntheticGridProvider('synthetic-test', 'Synthetic Test')

    await expect(
      provider.getGrid({
        ...baseRequest,
        variable: 'waves',
      } as GridRequest),
    ).rejects.toThrow('cannot synthesize marine wave_height data')
  })
})

function createWindGrid(
  request: GridRequest,
  provider: string,
  bounds = { west: -180, east: 180, south: -90, north: 90 },
): WeatherGrid {
  return {
    meta: {
      schemaVersion: '1.0',
      regionKey: request.regionKey,
      provider,
      model: request.model,
      variable: 'wind' as WeatherVariable,
      level: request.level,
      run: '2026-08-08T00:00:00.000Z',
      forecastTime: request.forecastTime,
      unit: 'm/s',
      nx: 2,
      ny: 2,
      west: bounds.west,
      east: bounds.east,
      south: bounds.south,
      north: bounds.north,
      resolution: 1,
      createdAt: '2026-08-08T00:00:00.000Z',
      expiresAt: '2099-01-01T00:00:00.000Z',
      noData: -9999,
    },
    u: [1, 2, 3, 4],
    v: [0, 1, 0, -1],
  }
}

function createScalarGrid(request: GridRequest, provider: string, unit: string, data: number[]): WeatherGrid {
  return {
    meta: {
      schemaVersion: '1.0',
      regionKey: request.regionKey,
      provider,
      model: request.model,
      variable: request.variable,
      level: request.level,
      run: '2026-08-08T00:00:00.000Z',
      forecastTime: request.forecastTime,
      unit,
      nx: 2,
      ny: 2,
      west: -180,
      east: 180,
      south: -90,
      north: 90,
      resolution: 1,
      createdAt: '2026-08-08T00:00:00.000Z',
      expiresAt: '2099-01-01T00:00:00.000Z',
      noData: -9999,
    },
    data,
  }
}

function createOpenMeteoGridResponses(count: number) {
  const width = OPEN_METEO_GRID_NX
  return Array.from({ length: count }, (_value, index) => ({
    latitude: 85 - Math.floor(index / width) * (170 / Math.max(1, Math.ceil(count / width) - 1)),
    longitude: -180 + (index % width) * (360 / Math.max(1, width - 1)),
    hourly: {
      time: ['2026-08-08T00:00', '2026-08-08T03:00'],
      temperature_2m: [-28 + (index % width) * 0.6 + Math.floor(index / width) * 4, -24 + (index % width) * 0.6 + Math.floor(index / width) * 4],
      precipitation: [(index % 7) * 0.15, 0.2 + (index % 3) * 0.1],
      cloud_cover: [20 + (index % 61), 35 + (index % 45)],
      pressure_msl: [990 + index * 0.05, 1000 + index * 0.03],
      wind_speed_10m: [4 + index * 0.01, 5 + index * 0.01],
      wind_direction_10m: [90, 120],
    },
  }))
}

function createInterpolatedOpenMeteoGridResponses(count: number) {
  return Array.from({ length: count }, (_value, index) => ({
    hourly: {
      time: ['2026-08-08T00:00', '2026-08-08T03:00'],
      temperature_2m: [index % OPEN_METEO_GRID_NX, (index % OPEN_METEO_GRID_NX) + 10],
      precipitation: [0, 2],
      cloud_cover: [20, 80],
      pressure_msl: [1000 + index * 0.01, 1002 + index * 0.01],
      wind_speed_10m: [2, 4],
      wind_direction_10m: [90, 180],
    },
  }))
}

function createJiamusiTemperatureGridResponses(url: string) {
  const params = new URL(url).searchParams
  const latitudes = (params.get('latitude') ?? '').split(',').filter(Boolean).map(Number)
  const longitudes = (params.get('longitude') ?? '').split(',').filter(Boolean).map(Number)

  return latitudes.map((latitude, index) => {
    const longitude = longitudes[index] ?? JIAMUSI_POINT.lon
    const temperature = 28.4 - Math.abs(latitude - JIAMUSI_POINT.lat) * 0.08 - Math.abs(longitude - JIAMUSI_POINT.lon) * 0.03
    return {
      latitude,
      longitude,
      hourly: {
        time: ['2026-08-12T04:00', '2026-08-12T05:00'],
        temperature_2m: [temperature, temperature + 0.2],
        precipitation: [0, 0],
        cloud_cover: [35, 38],
        pressure_msl: [1006, 1006.2],
        wind_speed_10m: [4.5, 4.7],
        wind_direction_10m: [170, 172],
      },
    }
  })
}

function createJiamusiPointWeatherResponse() {
  const dailyDates = Array.from({ length: 7 }, (_value, index) => `2026-08-${String(12 + index).padStart(2, '0')}`)
  return {
    utc_offset_seconds: 28800,
    timezone: 'Asia/Shanghai',
    timezone_abbreviation: 'GMT+8',
    current: {
      time: '2026-08-12T12:00',
      temperature_2m: 28.4,
      apparent_temperature: 31,
      relative_humidity_2m: 64,
      precipitation: 0,
      precipitation_probability: 10,
      rain: 0,
      cloud_cover: 42,
      pressure_msl: 1006,
      surface_pressure: 995,
      wind_speed_10m: 3.4,
      wind_direction_10m: 180,
      weather_code: 2,
    },
    daily: {
      time: dailyDates,
      weather_code: [2, 1, 61, 3, 2, 0, 1],
      temperature_2m_max: [31, 30, 29, 28, 30, 32, 31],
      temperature_2m_min: [21, 20, 19, 18, 20, 22, 21],
      uv_index_max: [6, 7, 4, 5, 6, 7, 6],
      sunrise: dailyDates.map((date) => `${date}T04:11`),
      sunset: dailyDates.map((date) => `${date}T18:38`),
      precipitation_sum: [0, 0, 3.2, 0.2, 0, 0, 0],
      rain_sum: [0, 0, 3.2, 0.2, 0, 0, 0],
      precipitation_probability_max: [10, 15, 70, 35, 20, 10, 15],
    },
    hourly: {
      time: dailyDates.flatMap((date) => [`${date}T08:00`, `${date}T12:00`, `${date}T20:00`]),
      temperature_2m: dailyDates.flatMap(() => [24, 28.4, 23]),
      precipitation: dailyDates.flatMap(() => [0, 0, 0.1]),
      precipitation_probability: dailyDates.flatMap(() => [10, 10, 20]),
      rain: dailyDates.flatMap(() => [0, 0, 0.1]),
      weather_code: dailyDates.flatMap(() => [1, 2, 2]),
    },
  }
}

function createJiamusiReverseGeocodeResponse() {
  return {
    display_name: '佳木斯市, 黑龙江省, 中国',
    address: {
      city: '佳木斯市',
      state: '黑龙江省',
      country: '中国',
    },
  }
}

function sampleScalarGridForTest(grid: WeatherGrid, lat: number, lon: number): number {
  if (!('data' in grid)) throw new Error('Expected scalar grid')
  const { meta } = grid
  const x = ((lon - meta.west) / (meta.east - meta.west)) * (meta.nx - 1)
  const y = ((meta.north - lat) / (meta.north - meta.south)) * (meta.ny - 1)
  const x0 = clampForTest(Math.floor(x), 0, meta.nx - 1)
  const x1 = clampForTest(x0 + 1, 0, meta.nx - 1)
  const y0 = clampForTest(Math.floor(y), 0, meta.ny - 1)
  const y1 = clampForTest(y0 + 1, 0, meta.ny - 1)
  const tx = x - x0
  const ty = y - y0
  const top = interpolateValidForTest(grid.data[y0 * meta.nx + x0], grid.data[y0 * meta.nx + x1], tx, meta.noData)
  const bottom = interpolateValidForTest(grid.data[y1 * meta.nx + x0], grid.data[y1 * meta.nx + x1], tx, meta.noData)
  return interpolateValidForTest(top, bottom, ty, meta.noData)
}

function sampleWavesGridForTest(grid: WeatherGrid, lat: number, lon: number): number | null {
  if (!('data' in grid)) throw new Error('Expected scalar grid')
  const { meta } = grid
  const x = ((lon - meta.west) / (meta.east - meta.west)) * (meta.nx - 1)
  const y = ((meta.north - lat) / (meta.north - meta.south)) * (meta.ny - 1)
  const x0 = clampForTest(Math.floor(x), 0, meta.nx - 1)
  const x1 = clampForTest(x0 + 1, 0, meta.nx - 1)
  const y0 = clampForTest(Math.floor(y), 0, meta.ny - 1)
  const y1 = clampForTest(y0 + 1, 0, meta.ny - 1)
  const neighbors = [grid.data[y0 * meta.nx + x0], grid.data[y0 * meta.nx + x1], grid.data[y1 * meta.nx + x0], grid.data[y1 * meta.nx + x1]]
  if (neighbors.some((value) => !Number.isFinite(value) || value === meta.noData)) return null
  const value = sampleScalarGridForTest(grid, lat, lon)
  return value === meta.noData ? null : value
}

function interpolateForTest(a: number, b: number, t: number): number {
  return a * (1 - t) + b * t
}

function interpolateValidForTest(a: number | undefined, b: number | undefined, t: number, noData: number): number {
  const aValid = Number.isFinite(a) && a !== noData
  const bValid = Number.isFinite(b) && b !== noData
  if (!aValid && !bValid) return noData
  if (!aValid) return b as number
  if (!bValid) return a as number
  return interpolateForTest(a as number, b as number, t)
}

function clampForTest(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function createMarineGridResponses(count: number) {
  return Array.from({ length: count }, (_value, index) => {
    if (index % 9 === 0) {
      return {
        hourly: {
          time: ['2026-08-11T00:00', '2026-08-11T01:00'],
        },
      }
    }
    return {
      hourly: {
        time: ['2026-08-11T00:00', '2026-08-11T01:00'],
        wave_height: [0.4 + (index % 11) * 0.1, 0.8 + (index % 11) * 0.1],
        wave_direction: [90, 110],
        wave_period: [6, 7],
      },
    }
  })
}

function createStaticWavesFallback(request: GridRequest): WeatherGrid {
  return {
    meta: {
      schemaVersion: '1.0',
      regionKey: 'global',
      provider: 'GlobalStaticMarineWaveFallback',
      model: request.model,
      variable: request.variable,
      level: request.level,
      run: '2026-08-11T00:00:00.000Z',
      forecastTime: request.forecastTime,
      unit: 'm',
      nx: 16,
      ny: 9,
      west: -180,
      east: 180,
      south: -85,
      north: 85,
      resolution: 24,
      createdAt: '2026-08-11T00:00:00.000Z',
      expiresAt: '2099-01-01T00:00:00.000Z',
      noData: -9999,
      dataSource: 'static-fallback',
      isSynthetic: false,
    },
    data: [
      -9999, -9999, -9999, -9999, -9999, -9999, -9999, -9999, -9999, -9999, -9999, -9999, -9999, -9999, -9999, -9999,
      2.6, 2.4, -9999, -9999, -9999, -9999, -9999, -9999, -9999, -9999, -9999, -9999, -9999, -9999, 2.1, 2.3,
      2.8, 2.5, 2.4, -9999, -9999, -9999, 2.2, 1.9, -9999, -9999, -9999, -9999, -9999, -9999, 2.6, 2.9,
      1.8, 1.7, 1.5, -9999, -9999, -9999, 1.4, 1.2, -9999, -9999, -9999, -9999, -9999, 1.9, 2.1, 2.0,
      1.5, 1.4, 1.3, 1.2, 1.1, -9999, -9999, 1.1, -9999, -9999, 1.3, 1.5, -9999, 1.8, 2.0, 1.6,
      2.0, 2.1, 1.8, 1.5, 1.3, -9999, -9999, -9999, -9999, 1.4, 1.6, 1.7, -9999, -9999, 2.4, 2.2,
      3.0, 3.2, 2.8, 2.5, 2.3, -9999, -9999, 2.1, 2.4, 2.6, 2.7, 2.8, -9999, -9999, 3.4, 3.1,
      -9999, -9999, -9999, -9999, -9999, -9999, -9999, -9999, -9999, -9999, -9999, -9999, -9999, -9999, 3.0, 2.8,
      -9999, -9999, -9999, -9999, -9999, -9999, -9999, -9999, -9999, -9999, -9999, -9999, -9999, -9999, -9999, -9999,
    ],
  }
}

function countRequestedCoordinates(url: string): number {
  const params = new URL(url).searchParams
  return params.get('latitude')?.split(',').filter(Boolean).length ?? 0
}

function createOpfsDirectory(fileText: string) {
  const fileHandle = {
    getFile: vi.fn(async () => ({
      text: vi.fn(async () => fileText),
    })),
  }
  const directory = {
    getDirectoryHandle: vi.fn(),
    getFileHandle: vi.fn(async () => fileHandle),
  }
  directory.getDirectoryHandle.mockResolvedValue(directory)
  return directory
}

function jsonResponse(body: unknown, ok = true, status = ok ? 200 : 500): Response {
  return {
    ok,
    status,
    json: async () => body,
  } as Response
}
