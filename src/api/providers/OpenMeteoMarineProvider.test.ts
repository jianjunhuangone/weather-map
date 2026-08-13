import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  buildMarineForecastUrl,
  buildMarineGridForecastUrl,
  GLOBAL_MARINE_GRID_SHAPE,
  isLikelyLand,
  MARINE_NO_DATA,
  normalizeMarineWaveForecast,
  OpenMeteoMarineProvider,
  type OpenMeteoMarineGridRequest,
} from './OpenMeteoMarineProvider'

describe('OpenMeteoMarineProvider waves preparation', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('builds an official Open-Meteo Marine no-key wave forecast URL', () => {
    const url = new URL(buildMarineForecastUrl({ lat: 35.5, lon: 139.7, forecastHours: 12 }))

    expect(url.origin + url.pathname).toBe('https://marine-api.open-meteo.com/v1/marine')
    expect(url.searchParams.get('latitude')).toBe('35.5')
    expect(url.searchParams.get('longitude')).toBe('139.7')
    expect(url.searchParams.get('hourly')).toBe('wave_height,wave_direction,wave_period')
    expect(url.searchParams.get('forecast_hours')).toBe('12')
    expect(url.searchParams.get('timezone')).toBe('auto')
    expect(url.searchParams.get('cell_selection')).toBe('sea')
    expect(url.searchParams.has('apikey')).toBe(false)
  })

  it('builds an official Open-Meteo Marine multi-coordinate wave grid URL', () => {
    const request = marineGridRequest()
    const url = new URL(buildMarineGridForecastUrl(request, [
      { lat: 35, lon: 120 },
      { lat: -20, lon: 150 },
    ]))

    expect(url.origin + url.pathname).toBe('https://marine-api.open-meteo.com/v1/marine')
    expect(url.searchParams.get('latitude')).toBe('35,-20')
    expect(url.searchParams.get('longitude')).toBe('120,150')
    expect(url.searchParams.get('hourly')).toBe('wave_height,wave_direction,wave_period')
    expect(url.searchParams.get('forecast_days')).toBe('2')
    expect(url.searchParams.get('timezone')).toBe('UTC')
    expect(url.searchParams.get('cell_selection')).toBe('sea')
    expect(url.searchParams.has('apikey')).toBe(false)
  })

  it('normalizes Open-Meteo Marine wave hourly response fields', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse({
          latitude: 25,
          longitude: 150,
          utc_offset_seconds: 32400,
          timezone: 'Asia/Tokyo',
          timezone_abbreviation: 'GMT+9',
          hourly: {
            time: ['2026-08-11T00:00', '2026-08-11T01:00'],
            wave_height: [1.2, 1.5],
            wave_direction: [90, 95],
            wave_period: [7.5, 8.1],
          },
        }),
      ),
    )

    const forecast = await new OpenMeteoMarineProvider().getWavePointForecast({
      lat: 25,
      lon: 150,
      forecastHours: 2,
    })

    expect(forecast.provider).toBe('Open-Meteo Marine API')
    expect(forecast.timezone).toBe('Asia/Tokyo')
    expect(forecast.hourly).toEqual([
      {
        time: '2026-08-11T00:00:00+09:00',
        waveHeight: 1.2,
        unit: 'm',
        waveDirection: 90,
        wavePeriod: 7.5,
        dataSource: 'forecast-api',
        isSynthetic: false,
      },
      {
        time: '2026-08-11T01:00:00+09:00',
        waveHeight: 1.5,
        unit: 'm',
        waveDirection: 95,
        wavePeriod: 8.1,
        dataSource: 'forecast-api',
        isSynthetic: false,
      },
    ])
    expect(forecast.attribution).toContain('Open-Meteo')
  })

  it('rejects likely land wave point forecasts instead of mapping them to the nearest sea cell', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        latitude: 31.23,
        longitude: 121.47,
        hourly: {
          time: ['2026-08-11T00:00'],
          wave_height: [1.2],
        },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(
      new OpenMeteoMarineProvider().getWavePointForecast({
        lat: 31.23,
        lon: 121.47,
        forecastHours: 1,
      }),
    ).rejects.toThrow('likely land coordinates')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('rejects incomplete marine wave responses instead of fabricating real wave data', () => {
    expect(() =>
      normalizeMarineWaveForecast({
        hourly: {
          time: ['2026-08-11T00:00'],
          wave_direction: [90],
          wave_period: [7],
        },
      }),
    ).toThrow('missing wave_height hourly data')
  })

  it('returns a global scalar waves grid with sea values and noData for missing land cells', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse(createMarineGridResponses(144))),
    )

    const grid = await new OpenMeteoMarineProvider().getGrid(marineGridRequest())

    expect(grid.meta.provider).toBe('Open-Meteo Marine Wave Forecast')
    expect(grid.meta.variable).toBe('waves')
    expect(grid.meta.unit).toBe('m')
    expect(grid.meta.dataSource).toBe('forecast-api')
    expect(grid.meta.isSynthetic).toBe(false)
    expect(grid.meta.west).toBe(-180)
    expect(grid.meta.east).toBe(180)
    expect(grid.meta.south).toBe(-85)
    expect(grid.meta.north).toBe(85)
    expect(grid.meta.nx).toBe(16)
    expect(grid.meta.ny).toBe(9)
    expect(grid.data).toHaveLength(144)
    expect(grid.data.some((value) => value === grid.meta.noData)).toBe(true)
    expect(grid.data.some((value) => value > 0 && value < 40)).toBe(true)
    expect(sampleGrid(grid, 12, 0)).toBe(grid.meta.noData)
    expect(sampleGrid(grid, 108, 42.5)).toBe(grid.meta.noData)
    expect(sampleGrid(grid, 12, 42.5)).toBe(grid.meta.noData)
    expect(sampleGrid(grid, -156, 0)).toBeCloseTo(2.15)
  })

  it('keeps typical ocean wave cells valid while masking land cells as noData', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse(createMarineGridResponses(GLOBAL_MARINE_GRID_SHAPE.nx * GLOBAL_MARINE_GRID_SHAPE.ny))),
    )

    const grid = await new OpenMeteoMarineProvider().getGrid(marineGridRequest())

    expect(sampleGrid(grid, 132, 18)).toBeGreaterThan(0)
    expect(sampleGrid(grid, 156, -40)).toBeGreaterThan(0)
    expect(sampleGrid(grid, -156, 40)).toBeGreaterThan(0)
    expect(sampleGrid(grid, 116, 40)).toBe(MARINE_NO_DATA)
    expect(sampleGrid(grid, 104, 31)).toBe(MARINE_NO_DATA)
    expect(isLikelyLand(18, 132)).toBe(false)
    expect(isLikelyLand(-40, 156)).toBe(false)
    expect(isLikelyLand(40, -156)).toBe(false)
    expect(isLikelyLand(40, 116)).toBe(true)
    expect(isLikelyLand(31, 104)).toBe(true)
  })

  it('rejects marine grid responses when all wave_height values are missing', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse(Array.from({ length: 144 }, () => ({ hourly: { time: ['2026-08-11T00:00'] } })))),
    )

    await expect(new OpenMeteoMarineProvider().getGrid(marineGridRequest())).rejects.toThrow('no valid sea wave_height values')
  })
})

function marineGridRequest(): OpenMeteoMarineGridRequest {
  return {
    regionKey: 'global',
    model: 'gfs',
    variable: 'waves',
    level: 'surface',
    forecastTime: '2026-08-11T00:30:00.000Z',
  }
}

function createMarineGridResponses(count: number) {
  return Array.from({ length: count }, (_value, index) => {
    if (index % 7 === 0) return { hourly: { time: ['2026-08-11T00:00', '2026-08-11T01:00'] } }
    return {
      latitude: 0,
      longitude: 0,
      hourly: {
        time: ['2026-08-11T00:00', '2026-08-11T01:00'],
        wave_height: [1 + index / 100, 2 + index / 100],
        wave_direction: [90, 95],
        wave_period: [7, 8],
      },
    }
  })
}

function sampleGrid(grid: Awaited<ReturnType<OpenMeteoMarineProvider['getGrid']>>, lon: number, lat: number): number {
  const x = Math.round(((lon - grid.meta.west) / (grid.meta.east - grid.meta.west)) * (grid.meta.nx - 1))
  const y = Math.round(((grid.meta.north - lat) / (grid.meta.north - grid.meta.south)) * (grid.meta.ny - 1))
  return grid.data[y * grid.meta.nx + x]
}

function jsonResponse(body: unknown, ok = true, status = ok ? 200 : 500): Response {
  return {
    ok,
    status,
    json: async () => body,
  } as Response
}
