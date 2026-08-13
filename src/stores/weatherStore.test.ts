import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PointWeather, Region, WeatherGrid } from '../types/weather'
import { WeatherDataManager } from '../api/WeatherDataManager'
import { useSettingsStore } from './settingsStore'
import { useWeatherStore } from './weatherStore'

vi.mock('../api/WeatherDataManager', () => ({
  WeatherDataManager: {
    getWeatherData: vi.fn(),
    getRasterOverlay: vi.fn(),
    getPointWeather: vi.fn(),
    getFallbackPointWeather: vi.fn(),
    getTimeline: vi.fn(),
  },
}))

const nanchang: Region = {
  regionKey: 'cn_jiangxi_nanchang',
  name: 'Nanchang',
  country: 'CN',
  province: 'Jiangxi',
  bbox: [115.27, 28.1, 116.58, 29.11],
  lat: 28.682,
  lon: 115.858,
}

const fuzhou: Region = {
  regionKey: 'cn_fujian_fuzhou',
  name: 'Fuzhou',
  country: 'CN',
  province: 'Fujian',
  bbox: [118.08, 25.15, 120.31, 26.49],
  lat: 26.0745,
  lon: 119.2965,
}

const grid: WeatherGrid = {
  meta: {
    schemaVersion: '1.0',
    regionKey: fuzhou.regionKey,
    provider: 'test',
    model: 'gfs',
    variable: 'wind',
    level: 'surface',
    run: '2026-08-08T00:00:00Z',
    forecastTime: '2026-08-08T12:00:00Z',
    unit: 'm/s',
    nx: 1,
    ny: 1,
    west: 118.08,
    east: 120.31,
    south: 25.15,
    north: 26.49,
    resolution: 1,
    createdAt: '2026-08-08T00:00:00Z',
    expiresAt: '2026-08-09T00:00:00Z',
    noData: -9999,
  },
  u: [1],
  v: [1],
}

function scalarGrid(overrides: Partial<WeatherGrid['meta']>, data: number[] = [7.3]): WeatherGrid {
  return {
    meta: {
      ...grid.meta,
      variable: 'temperature',
      level: 'surface',
      unit: 'C',
      ...overrides,
    },
    data,
  }
}

function wavesGrid(overrides: Partial<WeatherGrid['meta']> = {}, data: number[] = [1.2, 1.8, 2.4, 2.9]): WeatherGrid {
  return scalarGrid({
    variable: 'waves',
    level: 'surface',
    unit: 'm',
    provider: 'Open-Meteo Marine Wave Forecast',
    regionKey: 'global',
    west: 118,
    east: 120,
    south: 25,
    north: 27,
    nx: 2,
    ny: 2,
    dataSource: 'forecast-api',
    ...overrides,
  }, data)
}

function pointWeather(region: Region, overrides: Partial<PointWeather> = {}): PointWeather {
  return {
    regionKey: region.regionKey,
    name: region.name,
    lat: region.lat,
    lon: region.lon,
    temperature: 28,
    windSpeed: 5,
    windDirection: 'E',
    pressure: 1008,
    rain: 0,
    clouds: 40,
    humidity: 60,
    observedAt: '2026-08-08T12:00:00Z',
    ...overrides,
  }
}

describe('weather store region glue', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    delete (globalThis as Record<string, unknown>).__MAP_CLOUD_TILE_OVERLAYS__
    delete (globalThis as Record<string, unknown>).__MAP_CLOUD_RASTER_OVERLAYS__
    vi.mocked(WeatherDataManager.getWeatherData).mockResolvedValue(grid)
    vi.mocked(WeatherDataManager.getRasterOverlay).mockImplementation(async ({ id }) => ({
      id,
      kind: 'raster',
      provider: id === 'radar' ? 'RainViewer Public Weather Maps API' : 'NASA GIBS WMTS EPSG:3857',
      label: id === 'radar' ? 'Radar' : 'Satellite',
      urlTemplate: `https://tiles.example.test/${id}/{z}/{x}/{y}.png`,
      available: true,
      dataSource: 'raster-api',
    }))
    vi.mocked(WeatherDataManager.getPointWeather).mockResolvedValue(pointWeather(nanchang))
    vi.mocked(WeatherDataManager.getFallbackPointWeather).mockImplementation((region, lat, lon) => ({
      ...pointWeather(region, { lat, lon }),
    }))
  })

  it('does not switch region or reload grid for a nearby map center outside the bbox', async () => {
    const store = useWeatherStore()
    store.regions = [nanchang, fuzhou]
    store.region = fuzhou

    await store.resolveMapCenter({ lng: 114.2, lat: 28.68 })

    expect(store.region?.regionKey).toBe(fuzhou.regionKey)
    expect(WeatherDataManager.getWeatherData).not.toHaveBeenCalled()
  })

  it('loads the active weather overlay from the global grid identity', async () => {
    const store = useWeatherStore()
    store.regions = [nanchang, fuzhou]
    store.region = nanchang

    await store.loadActiveGrid()

    expect(WeatherDataManager.getWeatherData).toHaveBeenCalledWith(
      expect.objectContaining({
        regionKey: 'global',
        variable: 'wind',
        model: 'gfs',
        level: 'surface',
      }),
    )
  })

  it('requests pressure as a selectable global grid layer', async () => {
    const settings = useSettingsStore()
    const store = useWeatherStore()
    settings.setActiveLayer('pressure')
    store.regions = [nanchang, fuzhou]
    store.region = nanchang

    await store.loadActiveGrid()

    expect(WeatherDataManager.getWeatherData).toHaveBeenCalledWith(
      expect.objectContaining({
        regionKey: 'global',
        variable: 'pressure',
        model: 'gfs',
        level: 'surface',
      }),
    )
    expect(store.currentGrid).toEqual(grid)
  })

  it('requests waves as a visible surface marine grid even when the generic level is aloft', async () => {
    const settings = useSettingsStore()
    const store = useWeatherStore()
    settings.setLevel('850')
    settings.setActiveLayer('waves')
    vi.mocked(WeatherDataManager.getWeatherData).mockResolvedValueOnce(wavesGrid())

    await store.loadActiveGrid()

    expect(WeatherDataManager.getWeatherData).toHaveBeenCalledWith(
      expect.objectContaining({
        regionKey: 'global',
        variable: 'waves',
        model: 'gfs',
        level: 'surface',
      }),
    )
    expect(store.currentGrid?.meta.variable).toBe('waves')
    expect(store.currentGrid?.meta.level).toBe('surface')
    expect(store.currentGrid?.meta.coverage).toBe('ocean')
    expect(store.currentGrid?.meta.noDataSemantics).toBe('land-or-missing')
    expect(store.error).toBe('')
  })

  it('marks waves fallback as displayable instead of hiding it as unavailable', async () => {
    const settings = useSettingsStore()
    const store = useWeatherStore()
    settings.setActiveLayer('waves')
    vi.mocked(WeatherDataManager.getWeatherData).mockResolvedValueOnce(
      wavesGrid({ provider: 'Marine fallback wave forecast', dataSource: 'fallback' }),
    )

    await store.loadActiveGrid()

    expect(store.currentGrid?.meta.dataSource).toBe('fallback')
    expect(store.currentGrid?.meta.coverage).toBe('ocean')
    expect(store.currentGrid?.meta.noDataSemantics).toBe('land-or-missing')
    expect(store.error).toBe('海浪数据为备用预报')
  })

  it('surfaces unavailable waves grids as no data instead of failing silently', async () => {
    const settings = useSettingsStore()
    const store = useWeatherStore()
    settings.setActiveLayer('waves')
    vi.mocked(WeatherDataManager.getWeatherData).mockResolvedValueOnce(
      wavesGrid({
        provider: 'Open-Meteo Marine Wave Forecast unavailable',
        dataSource: 'unavailable',
      }, [-9999, -9999, -9999, -9999]),
    )

    await store.loadActiveGrid()

    expect(store.currentGrid?.meta.variable).toBe('waves')
    expect(store.error).toBe('暂无海浪数据')
  })

  it('ignores late grid responses so picker sampling cannot use an older temperature time', async () => {
    const settings = useSettingsStore()
    const store = useWeatherStore()
    settings.setActiveLayer('temperature')
    store.forecastTime = '2026-08-08T12:00:00Z'
    let resolveFirst!: (grid: WeatherGrid) => void
    let resolveSecond!: (grid: WeatherGrid) => void
    vi.mocked(WeatherDataManager.getWeatherData)
      .mockReturnValueOnce(new Promise((resolve) => {
        resolveFirst = resolve
      }))
      .mockReturnValueOnce(new Promise((resolve) => {
        resolveSecond = resolve
      }))

    const firstLoad = store.loadActiveGrid()
    store.forecastTime = '2026-08-08T18:00:00Z'
    const secondLoad = store.loadActiveGrid()

    resolveSecond(scalarGrid({ forecastTime: '2026-08-08T18:00:00Z' }, [18]))
    await secondLoad
    resolveFirst(scalarGrid({ forecastTime: '2026-08-08T12:00:00Z' }, [12]))
    await firstLoad

    expect(store.currentGrid?.meta.forecastTime).toBe('2026-08-08T18:00:00Z')
    expect(store.sample).toBeNull()
    expect(store.loading).toBe(false)
  })

  it('samples the newest accepted grid after an older grid request resolves late', async () => {
    const settings = useSettingsStore()
    const store = useWeatherStore()
    settings.setActiveLayer('temperature')
    store.regions = [nanchang, fuzhou]
    store.region = fuzhou
    store.forecastTime = '2026-08-08T12:00:00Z'
    let resolveFirst!: (grid: WeatherGrid) => void
    let resolveSecond!: (grid: WeatherGrid) => void
    vi.mocked(WeatherDataManager.getWeatherData)
      .mockReturnValueOnce(new Promise((resolve) => {
        resolveFirst = resolve
      }))
      .mockReturnValueOnce(new Promise((resolve) => {
        resolveSecond = resolve
      }))
    vi.mocked(WeatherDataManager.getPointWeather).mockResolvedValueOnce(
      pointWeather(fuzhou, {
        temperature: 18.5,
        forecastAt: '2026-08-08T18:00:00Z',
        dataSource: 'forecast-api',
        isSynthetic: false,
      }),
    )

    const firstLoad = store.loadActiveGrid()
    store.forecastTime = '2026-08-08T18:00:00Z'
    const secondLoad = store.loadActiveGrid()

    resolveSecond(scalarGrid({ forecastTime: '2026-08-08T18:00:00Z' }, [18]))
    await secondLoad
    resolveFirst(scalarGrid({ forecastTime: '2026-08-08T12:00:00Z' }, [7.3]))
    await firstLoad
    await store.inspectPoint({ lng: 119.3, lat: 26.08, x: 100, y: 120 })

    expect(store.currentGrid?.meta.forecastTime).toBe('2026-08-08T18:00:00Z')
    expect(store.sample).toMatchObject({
      variable: 'temperature',
      value: 18,
      gridContext: expect.objectContaining({
        forecastTime: '2026-08-08T18:00:00Z',
      }),
    })
    expect(store.pointDetail?.temperature).toBe(18.5)
  })

  it('does not request a WeatherGrid when a raster tile layer is active', async () => {
    const settings = useSettingsStore()
    const store = useWeatherStore()
    settings.setActiveLayer('radar')
    store.currentGrid = grid
    store.sample = {
      variable: 'wind',
      label: 'wind',
      unit: 'm/s',
      value: 1,
      formatted: '1.0 m/s',
      lat: 28.68,
      lon: 115.86,
    }

    await store.loadActiveGrid()

    expect(WeatherDataManager.getWeatherData).not.toHaveBeenCalled()
    expect(store.currentGrid).toBeNull()
    expect(store.sample).toBeNull()
    expect(store.error).toBe('')
  })

  it('loads and publishes raster overlay metadata for the active tile layer', async () => {
    const settings = useSettingsStore()
    const store = useWeatherStore()
    settings.setActiveLayer('radar')

    await store.loadActiveRasterOverlay()

    expect(WeatherDataManager.getRasterOverlay).toHaveBeenCalledWith({ id: 'radar' })
    expect(store.rasterOverlays.radar).toMatchObject({
      id: 'radar',
      kind: 'raster',
      available: true,
      dataSource: 'raster-api',
    })
    expect(store.rasterError).toBe('')
    expect(((globalThis as Record<string, unknown>).__MAP_CLOUD_TILE_OVERLAYS__ as Record<string, unknown>).radar).toEqual(
      store.rasterOverlays.radar,
    )
  })

  it('loads satellite raster metadata as a legal tile layer', async () => {
    const settings = useSettingsStore()
    const store = useWeatherStore()
    settings.setActiveLayer('satellite')
    vi.mocked(WeatherDataManager.getRasterOverlay).mockResolvedValueOnce({
      id: 'satellite',
      kind: 'raster',
      provider: 'NASA GIBS WMTS EPSG:3857',
      label: 'Satellite',
      urlTemplate: '',
      available: false,
      dataSource: 'unavailable',
      errorReason: 'metadata unavailable',
    })

    await store.loadActiveRasterOverlay()

    expect(store.error).toBe('')
    expect(WeatherDataManager.getRasterOverlay).toHaveBeenCalledWith({ id: 'satellite' })
    expect(store.rasterError).toBe('metadata unavailable')
    expect(store.rasterOverlays.satellite?.available).toBe(false)
  })

  it('does not reload global weather grid when selecting a search region', async () => {
    const store = useWeatherStore()
    store.regions = [nanchang, fuzhou]
    store.region = nanchang

    await store.selectRegion(fuzhou)

    expect(store.region?.regionKey).toBe(fuzhou.regionKey)
    expect(store.mapTarget?.regionKey).toBe(fuzhou.regionKey)
    expect(WeatherDataManager.getWeatherData).not.toHaveBeenCalled()
  })

  it('uses nearest click region identity for point weather when bbox matching misses', async () => {
    const store = useWeatherStore()
    store.regions = [nanchang, fuzhou]
    store.region = fuzhou

    await store.inspectPoint({ lng: 114.2, lat: 28.68, x: 100, y: 120 })

    expect(WeatherDataManager.getPointWeather).toHaveBeenCalledWith({
      regionKey: nanchang.regionKey,
      lat: 28.68,
      lon: 114.2,
    })
    expect(WeatherDataManager.getWeatherData).not.toHaveBeenCalled()
  })

  it('does not sample a stale temperature grid when active level or time has changed', async () => {
    const settings = useSettingsStore()
    const store = useWeatherStore()
    settings.setActiveLayer('temperature')
    settings.setLevel('850')
    store.regions = [nanchang, fuzhou]
    store.region = nanchang
    store.forecastTime = '2026-08-08T18:00:00Z'
    store.currentGrid = scalarGrid({
      variable: 'temperature',
      level: 'surface',
      forecastTime: '2026-08-08T12:00:00Z',
    })
    vi.mocked(WeatherDataManager.getPointWeather).mockResolvedValueOnce(
      pointWeather(nanchang, { temperature: 27, forecastAt: '2026-08-08T12:00:00Z' }),
    )

    await store.inspectPoint({ lng: 119.3, lat: 26.08, x: 100, y: 120 })

    expect(store.sample).toBeNull()
    expect(store.pointDetail?.temperature).toBe(27)
    expect(store.pointDetail?.detailContext).toMatchObject({
      kind: 'surface-point-forecast',
      level: 'surface',
      model: 'gfs',
      forecastTime: '2026-08-08T12:00:00Z',
    })
  })

  it('does not let a mismatched temperature grid sample replace trusted point weather', async () => {
    const settings = useSettingsStore()
    const store = useWeatherStore()
    settings.setActiveLayer('temperature')
    settings.setLevel('surface')
    store.regions = [nanchang, fuzhou]
    store.region = fuzhou
    store.forecastTime = '2026-08-08T12:00:00Z'
    store.currentGrid = scalarGrid({
      variable: 'temperature',
      level: 'surface',
      forecastTime: '2026-08-08T12:00:00Z',
    }, [7.3])
    vi.mocked(WeatherDataManager.getPointWeather).mockResolvedValueOnce(
      pointWeather(fuzhou, {
        name: 'Jiamusi point',
        temperature: 30,
        forecastAt: '2026-08-08T12:00:00Z',
        dataSource: 'forecast-api',
        isSynthetic: false,
      }),
    )

    await store.inspectPoint({ lng: 119.3, lat: 26.08, x: 100, y: 120 })

    expect(store.pointDetail).toMatchObject({
      name: 'Jiamusi point',
      temperature: 30,
      dataSource: 'forecast-api',
      isSynthetic: false,
    })
    expect(store.sample).toBeNull()
    expect(store.sampleAnchor).toEqual({ x: 100, y: 120 })
  })

  it('keeps a close surface temperature layer sample distinct from trusted point weather', async () => {
    const settings = useSettingsStore()
    const store = useWeatherStore()
    settings.setActiveLayer('temperature')
    settings.setLevel('surface')
    store.regions = [nanchang, fuzhou]
    store.region = fuzhou
    store.forecastTime = '2026-08-08T12:00:00Z'
    store.currentGrid = scalarGrid({
      variable: 'temperature',
      level: 'surface',
      forecastTime: '2026-08-08T12:00:00Z',
    }, [29.6])
    vi.mocked(WeatherDataManager.getPointWeather).mockResolvedValueOnce(
      pointWeather(fuzhou, {
        temperature: 30,
        forecastAt: '2026-08-08T12:00:00Z',
        dataSource: 'forecast-api',
        isSynthetic: false,
      }),
    )

    await store.inspectPoint({ lng: 119.3, lat: 26.08, x: 100, y: 120 })

    expect(store.sample).toMatchObject({
      variable: 'temperature',
      value: 29.6,
      gridContext: expect.objectContaining({
        kind: 'overlay-grid',
        level: 'surface',
      }),
    })
    expect(store.pointDetail?.temperature).toBe(30)
  })

  it('keeps grid sampling available when point weather falls back to synthetic data', async () => {
    const settings = useSettingsStore()
    const store = useWeatherStore()
    settings.setActiveLayer('temperature')
    settings.setLevel('surface')
    store.regions = [nanchang, fuzhou]
    store.region = fuzhou
    store.forecastTime = '2026-08-08T12:00:00Z'
    store.currentGrid = scalarGrid({
      variable: 'temperature',
      level: 'surface',
      forecastTime: '2026-08-08T12:00:00Z',
    }, [7.3])
    vi.mocked(WeatherDataManager.getPointWeather).mockRejectedValueOnce(new Error('point provider unavailable'))
    vi.mocked(WeatherDataManager.getFallbackPointWeather).mockReturnValueOnce(
      pointWeather(fuzhou, {
        temperature: 7.3,
        dataSource: 'synthetic',
        isSynthetic: true,
      }),
    )

    await store.inspectPoint({ lng: 119.3, lat: 26.08, x: 100, y: 120 })

    expect(store.pointDetail).toMatchObject({
      temperature: 7.3,
      dataSource: 'synthetic',
      isSynthetic: true,
    })
    expect(store.sample).toMatchObject({
      variable: 'temperature',
      value: 7.3,
    })
  })

  it('keeps overlay temperature sample context distinct from surface point detail context', async () => {
    const settings = useSettingsStore()
    const store = useWeatherStore()
    settings.setActiveLayer('temperature')
    settings.setLevel('850')
    store.regions = [nanchang, fuzhou]
    store.region = nanchang
    store.forecastTime = '2026-08-08T12:00:00Z'
    store.currentGrid = scalarGrid({
      variable: 'temperature',
      level: '850',
      model: 'gfs',
      forecastTime: '2026-08-08T12:00:00Z',
    })
    vi.mocked(WeatherDataManager.getPointWeather).mockResolvedValueOnce(
      pointWeather(nanchang, { temperature: 27, forecastAt: '2026-08-08T12:00:00Z' }),
    )

    await store.inspectPoint({ lng: 119.3, lat: 26.08, x: 100, y: 120 })

    expect(store.sample).toMatchObject({
      variable: 'temperature',
      value: 7.3,
      formatted: '7.3 C',
      gridContext: {
        kind: 'overlay-grid',
        variable: 'temperature',
        model: 'gfs',
        level: '850',
        forecastTime: '2026-08-08T12:00:00Z',
      },
    })
    expect(store.pointDetail).toMatchObject({
      temperature: 27,
      detailContext: {
        kind: 'surface-point-forecast',
        variable: 'temperature',
        model: 'gfs',
        level: 'surface',
        forecastTime: '2026-08-08T12:00:00Z',
      },
    })
  })

  it('samples waves from the surface marine grid after an aloft level was selected', async () => {
    const settings = useSettingsStore()
    const store = useWeatherStore()
    settings.setLevel('500')
    settings.setActiveLayer('waves')
    store.regions = [nanchang, fuzhou]
    store.region = fuzhou
    store.forecastTime = '2026-08-08T12:00:00Z'
    store.currentGrid = wavesGrid({
      model: 'gfs',
      forecastTime: '2026-08-08T12:00:00Z',
      dataSource: 'fallback',
    })
    vi.mocked(WeatherDataManager.getPointWeather).mockResolvedValueOnce(pointWeather(fuzhou))

    await store.inspectPoint({ lng: 119, lat: 26, x: 100, y: 120 })

    expect(store.sample).toMatchObject({
      variable: 'waves',
      unit: 'm',
      dataSource: 'fallback',
      gridContext: expect.objectContaining({
        variable: 'waves',
        level: 'surface',
      }),
    })
    expect(store.pointDetail?.temperature).toBe(28)
  })

  it('keeps point weather inspection working for satellite raster tiles without grid sampling', async () => {
    const settings = useSettingsStore()
    const store = useWeatherStore()
    settings.setActiveLayer('satellite')
    store.regions = [nanchang, fuzhou]
    store.region = nanchang
    store.currentGrid = grid
    vi.mocked(WeatherDataManager.getPointWeather).mockResolvedValueOnce(
      pointWeather(fuzhou, { name: 'Satellite click point', lat: 26.08, lon: 119.3 }),
    )

    await store.inspectPoint({ lng: 119.3, lat: 26.08, x: 160, y: 180 })

    expect(WeatherDataManager.getWeatherData).not.toHaveBeenCalled()
    expect(WeatherDataManager.getPointWeather).toHaveBeenCalledWith({
      regionKey: fuzhou.regionKey,
      lat: 26.08,
      lon: 119.3,
    })
    expect(store.sample).toBeNull()
    expect(store.sampleAnchor).toEqual({ x: 160, y: 180 })
    expect(settings.resolvedActiveLayer).toBe('satellite')
    expect(store.pointDetail?.name).toBe('Satellite click point')
  })

  it('passes each clicked coordinate through to point weather without rewriting it', async () => {
    const store = useWeatherStore()
    store.regions = [nanchang, fuzhou]
    store.region = nanchang

    await store.inspectPoint({ lng: 115.86, lat: 28.68, x: 100, y: 120 })
    await store.inspectPoint({ lng: 119.3, lat: 26.08, x: 160, y: 180 })

    expect(WeatherDataManager.getPointWeather).toHaveBeenNthCalledWith(1, {
      regionKey: nanchang.regionKey,
      lat: 28.68,
      lon: 115.86,
    })
    expect(WeatherDataManager.getPointWeather).toHaveBeenNthCalledWith(2, {
      regionKey: fuzhou.regionKey,
      lat: 26.08,
      lon: 119.3,
    })
  })

  it('keeps the returned point display name in bottom detail without opening popup by default', async () => {
    const store = useWeatherStore()
    store.regions = [nanchang, fuzhou]
    store.region = nanchang
    vi.mocked(WeatherDataManager.getPointWeather).mockResolvedValueOnce({
      ...pointWeather(nanchang),
      name: 'Tengwang Pavilion',
      lat: 28.6829,
      lon: 115.8579,
    })

    await store.inspectPoint({ lng: 115.8579, lat: 28.6829, x: 100, y: 120 })

    expect(store.popup).toBeNull()
    expect(store.pointDetail?.name).toBe('Tengwang Pavilion')
    expect(store.pointDetail?.regionKey).toBe(nanchang.regionKey)
    expect(store.pointDetail?.lat).toBe(28.6829)
    expect(store.pointDetail?.lon).toBe(115.8579)
  })

  it('keeps extended forecast fields for bottom point detail without opening popup by default', async () => {
    const store = useWeatherStore()
    store.regions = [nanchang]
    store.region = nanchang
    vi.mocked(WeatherDataManager.getPointWeather).mockResolvedValueOnce(
      pointWeather(nanchang, {
        name: 'Bayi Square',
        weatherCode: 61,
        weatherLabel: 'Rain',
        temperatureMax: 31,
        temperatureMin: 24,
        apparentTemperature: 33,
        precipitationProbability: 72,
        uvIndex: 6.4,
        sunrise: '2026-08-09T05:42:00Z',
        sunset: '2026-08-09T18:54:00Z',
        forecastAt: '2026-08-09T12:00:00Z',
        dataSource: 'forecast-api',
        isSynthetic: false,
      }),
    )

    await store.inspectPoint({ lng: 115.9, lat: 28.68, x: 100, y: 120 })

    expect(store.popup).toBeNull()
    expect(store.pointDetail).toMatchObject({
      name: 'Bayi Square',
      weatherCode: 61,
      weatherLabel: 'Rain',
      temperatureMax: 31,
      temperatureMin: 24,
      apparentTemperature: 33,
      precipitationProbability: 72,
      uvIndex: 6.4,
      sunrise: '2026-08-09T05:42:00Z',
      sunset: '2026-08-09T18:54:00Z',
      forecastAt: '2026-08-09T12:00:00Z',
      dataSource: 'forecast-api',
      isSynthetic: false,
    })
  })

  it('bridges daily forecast data into the UI forecastDays alias', async () => {
    const store = useWeatherStore()
    store.regions = [nanchang]
    store.region = nanchang
    const dailyForecast: PointWeather['dailyForecast'] = [
      {
        date: '2026-08-10',
        weatherCode: 61,
        weatherLabel: 'Light rain',
        temperatureMax: 30,
        temperatureMin: 23,
        precipitationProbability: 65,
        precipitationAmount: 3.5,
        rainAmount: 3.5,
        hasRain: true,
        dataSource: 'forecast-api',
        isSynthetic: false,
      },
    ]

    vi.mocked(WeatherDataManager.getPointWeather).mockResolvedValueOnce(
      pointWeather(nanchang, {
        name: 'Forecast Point',
        dailyForecast,
        hourlyTrend: [
          {
            time: '2026-08-10T12:00:00Z',
            period: 'noon',
            temperature: 28,
            precipitationProbability: 65,
            precipitationAmount: 0.8,
            rainAmount: 0.8,
            weatherCode: 61,
            weatherLabel: 'Light rain',
            dataSource: 'forecast-api',
            isSynthetic: false,
          },
        ],
      }),
    )

    await store.inspectPoint({ lng: 115.9, lat: 28.68, x: 100, y: 120 })

    expect(store.pointDetail?.dailyForecast).toEqual(dailyForecast)
    expect(store.pointDetail?.forecastDays).toEqual(dailyForecast)
    expect(store.pointDetail?.hourlyTrend?.[0]).toMatchObject({
      period: 'noon',
      temperature: 28,
    })
    expect(store.popup).toBeNull()
  })

  it('keeps legacy forecastDays data available as dailyForecast during handoff', () => {
    const store = useWeatherStore()
    const forecastDays: PointWeather['forecastDays'] = [
      {
        date: '2026-08-11',
        temperatureMax: 32,
        temperatureMin: 25,
        hasRain: false,
      },
    ]

    store.setInspectionPoint(pointWeather(nanchang, { forecastDays }))

    expect(store.pointDetail?.dailyForecast).toEqual(forecastDays)
    expect(store.pointDetail?.forecastDays).toEqual(forecastDays)
  })

  it('does not force the current region name into fallback popup data', async () => {
    const store = useWeatherStore()
    store.regions = [nanchang]
    store.region = nanchang
    vi.mocked(WeatherDataManager.getPointWeather).mockRejectedValueOnce(new Error('point provider unavailable'))

    await store.inspectPoint({ lng: 120.77, lat: 30.75, x: 180, y: 200 })

    expect(WeatherDataManager.getFallbackPointWeather).toHaveBeenCalledWith(
      expect.objectContaining({
        regionKey: nanchang.regionKey,
        name: '30.75, 120.77',
      }),
      30.75,
      120.77,
    )
    expect(store.popup).toBeNull()
    expect(store.pointDetail?.name).toBe('30.75, 120.77')
    expect(store.pointDetail?.name).not.toBe(nanchang.name)
  })

  it('does not open popup in the default click flow', async () => {
    const store = useWeatherStore()
    store.regions = [nanchang]
    store.region = nanchang

    await store.inspectPoint({ lng: 115.8579, lat: 28.6829, x: 100, y: 120 })

    expect(store.popup).toBeNull()
    expect(store.pointDetail?.name).toBe(nanchang.name)
    expect(store.sampleAnchor).toEqual({ x: 100, y: 120 })
  })

  it('keeps bottom point detail visible when only an explicit popup is closed', () => {
    const store = useWeatherStore()
    const point = pointWeather(nanchang)
    store.pointDetail = point
    store.popup = point

    store.closePopup()

    expect(store.popup).toBeNull()
    expect(store.pointDetail).toEqual(point)
  })

  it('clears bottom point detail and click anchor when detail is closed', async () => {
    const store = useWeatherStore()
    store.regions = [nanchang]
    store.region = nanchang

    await store.inspectPoint({ lng: 115.8579, lat: 28.6829, x: 100, y: 120 })

    store.closePointDetail()

    expect(store.pointDetail).toBeNull()
    expect(store.sample).toBeNull()
    expect(store.sampleAnchor).toBeNull()
  })

  it('clears popup and bottom point detail with closeInspection', async () => {
    const store = useWeatherStore()
    store.regions = [nanchang]
    store.region = nanchang

    await store.inspectPoint({ lng: 115.8579, lat: 28.6829, x: 100, y: 120 })
    store.closeInspection()

    expect(store.sample).toBeNull()
    expect(store.sampleAnchor).toBeNull()
    expect(store.popup).toBeNull()
    expect(store.pointDetail).toBeNull()
  })

  it('does not let a stale point-weather response overwrite the latest click', async () => {
    const store = useWeatherStore()
    store.regions = [nanchang, fuzhou]
    store.region = nanchang
    let resolveFirst!: (point: PointWeather) => void
    const first = new Promise<PointWeather>((resolve) => {
      resolveFirst = resolve
    })
    vi.mocked(WeatherDataManager.getPointWeather)
      .mockReturnValueOnce(first)
      .mockResolvedValueOnce(pointWeather(fuzhou, { name: 'Fuzhou Station', lat: 26.08, lon: 119.3 }))

    const firstInspection = store.inspectPoint({ lng: 115.86, lat: 28.68, x: 100, y: 120 })
    await store.inspectPoint({ lng: 119.3, lat: 26.08, x: 160, y: 180 })
    resolveFirst(pointWeather(nanchang, { name: 'Late Nanchang Response', lat: 28.68, lon: 115.86 }))
    await firstInspection

    expect(store.pointDetail?.name).toBe('Fuzhou Station')
    expect(store.pointDetail?.lat).toBe(26.08)
    expect(store.pointDetail?.lon).toBe(119.3)
  })
})
