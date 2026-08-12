import { describe, expect, it } from 'vitest'
import {
  MARINE_GRID_WEATHER_VARIABLES,
  PERFORMANCE_LEVELS,
  VECTOR_WEATHER_LAYER_IDS,
  isExtendedGridWeatherVariable,
  isGridWeatherVariable,
  isMarineGridWeatherVariable,
  isRasterWeatherLayerId,
  normalizeWeatherLayerId,
  isVectorWeatherLayerId,
} from './weather'
import type { PointWeather, RasterOverlayMeta, SampledWeatherValue, WeatherGridMeta, WeatherLayerId } from './weather'
import type {
  MarineGridRequest,
  PlannedWeatherLayerId,
  TropicalCycloneOverlayMeta,
  WeatherTileManifest,
} from './weather'

describe('weather type contracts', () => {
  it('allows point weather details to carry optional forecast fields', () => {
    const point: PointWeather = {
      regionKey: 'cn_jiangxi_nanchang',
      name: 'Tengwang Pavilion',
      lat: 28.6829,
      lon: 115.8579,
      weatherCode: 61,
      weatherLabel: '降雨',
      temperature: 28,
      temperatureMax: 31,
      temperatureMin: 24,
      apparentTemperature: 33,
      windSpeed: 5.2,
      windDirection: 'E',
      pressure: 1008,
      rain: 1.4,
      precipitationProbability: 72,
      clouds: 80,
      humidity: 68,
      uvIndex: 6.4,
      sunrise: '2026-08-09T05:42:00Z',
      sunset: '2026-08-09T18:54:00Z',
      forecastAt: '2026-08-09T12:00:00Z',
      dailyForecast: [
        {
          date: '2026-08-09',
          weatherCode: 61,
          weatherLabel: '降雨',
          temperatureMax: 31,
          temperatureMin: 24,
          precipitationProbability: 72,
          precipitationAmount: 4.2,
          rainAmount: 4.2,
          hasRain: true,
          dataSource: 'forecast-api',
          isSynthetic: false,
        },
      ],
      forecastDays: [
        {
          date: '2026-08-09',
          weatherCode: 61,
          weatherLabel: '\u964d\u96e8',
          temperatureMax: 31,
          temperatureMin: 24,
          precipitationProbability: 72,
          precipitationAmount: 4.2,
          rainAmount: 4.2,
          hasRain: true,
          dataSource: 'forecast-api',
          isSynthetic: false,
        },
      ],
      hourlyTrend: [
        {
          time: '2026-08-09T12:00:00Z',
          period: 'noon',
          temperature: 30,
          precipitationProbability: 72,
          precipitationAmount: 0.8,
          rainAmount: 0.8,
          weatherCode: 61,
          weatherLabel: '降雨',
          dataSource: 'forecast-api',
          isSynthetic: false,
        },
      ],
      dataSource: 'forecast-api',
      isSynthetic: false,
      observedAt: '2026-08-09T12:00:00Z',
    }

    expect(point.name).toBe('Tengwang Pavilion')
    expect(point.weatherLabel).toBe('降雨')
    expect(point.dailyForecast?.[0].hasRain).toBe(true)
    expect(point.forecastDays?.[0].hasRain).toBe(true)
    expect(point.hourlyTrend?.[0].period).toBe('noon')
    expect(point.isSynthetic).toBe(false)
  })

  it('keeps overlay samples separate from point forecast values', () => {
    const overlayRain: SampledWeatherValue = {
      variable: 'rain',
      label: '降雨',
      unit: 'mm',
      value: 0.5,
      formatted: '0.5 mm',
      lat: 30,
      lon: 120,
      gridContext: {
        kind: 'overlay-grid',
        variable: 'rain',
        model: 'gfs',
        level: '850',
        forecastTime: '2026-08-09T18:00:00Z',
      },
    }
    const point: PointWeather = {
      regionKey: 'global',
      name: '点击位置 30.00°N, 120.00°E',
      lat: 30,
      lon: 120,
      weatherLabel: '多云',
      temperature: 26,
      windSpeed: 4,
      windDirection: 'E',
      pressure: 1012,
      rain: 0,
      clouds: 52,
      humidity: 66,
      dataSource: 'forecast-api',
      detailContext: {
        kind: 'surface-point-forecast',
        variable: 'temperature',
        model: 'gfs',
        level: 'surface',
        forecastTime: '2026-08-09T12:00:00Z',
      },
      isSynthetic: false,
      forecastAt: '2026-08-09T12:00:00Z',
      observedAt: '2026-08-09T12:00:00Z',
    }

    expect(overlayRain.value).not.toBe(point.rain)
    expect(overlayRain.formatted).toBe('0.5 mm')
    expect(point.rain).toBe(0)
    expect(point.dataSource).toBe('forecast-api')
    expect(overlayRain.gridContext?.level).toBe('850')
    expect(point.detailContext?.level).toBe('surface')
    expect(overlayRain.gridContext?.kind).not.toBe(point.detailContext?.kind)
  })

  it('keeps weather grid source markers optional for existing grid providers', () => {
    const meta: WeatherGridMeta = {
      schemaVersion: '1.0',
      regionKey: 'cn_jiangxi_nanchang',
      provider: 'Open-Meteo',
      model: 'gfs',
      variable: 'wind',
      level: 'surface',
      run: '2026-08-09T00:00:00Z',
      forecastTime: '2026-08-09T12:00:00Z',
      unit: 'm/s',
      nx: 1,
      ny: 1,
      west: 115.27,
      east: 116.58,
      south: 28.1,
      north: 29.11,
      resolution: 1,
      createdAt: '2026-08-09T00:00:00Z',
      expiresAt: '2026-08-09T01:00:00Z',
      noData: -9999,
    }

    expect(meta.provider).toBe('Open-Meteo')
    expect(meta.isSynthetic).toBeUndefined()
  })

  it('separates grid variables from active raster tile overlay layer ids', () => {
    const gridLayer: WeatherLayerId = 'wind'
    const pressureLayer: WeatherLayerId = 'pressure'
    const rasterLayer: WeatherLayerId = 'radar'
    const satelliteMeta: RasterOverlayMeta = {
      id: 'satellite',
      kind: 'raster',
      provider: 'Public raster tile provider',
      label: 'Satellite',
      urlTemplate: 'https://example.test/satellite/{z}/{x}/{y}.png',
      tileSize: 256,
      minZoom: 1,
      maxZoom: 8,
      times: [{ time: '2026-08-11T00:00:00Z', label: '00:00' }],
      activeTime: '2026-08-11T00:00:00Z',
      dataSource: 'forecast-api',
    }

    expect(isGridWeatherVariable(gridLayer)).toBe(true)
    expect(isRasterWeatherLayerId(gridLayer)).toBe(false)
    expect(isGridWeatherVariable(pressureLayer)).toBe(true)
    expect(isRasterWeatherLayerId(pressureLayer)).toBe(false)
    expect(normalizeWeatherLayerId(pressureLayer)).toBe('pressure')
    expect(isGridWeatherVariable(rasterLayer)).toBe(false)
    expect(isRasterWeatherLayerId(rasterLayer)).toBe(true)
    expect(isRasterWeatherLayerId('satellite')).toBe(true)
    expect(normalizeWeatherLayerId('satellite')).toBe('satellite')
    expect(satelliteMeta.kind).toBe('raster')
    expect(satelliteMeta.urlTemplate).toContain('{z}/{x}/{y}')
  })

  it('publishes performance levels as a stable desktop tuning contract', () => {
    expect(PERFORMANCE_LEVELS).toEqual(['auto', 'low', 'medium', 'high', 'ultra'])
  })

  it('activates waves as a runtime marine grid layer while hurricane stays planned vector', () => {
    const wavesLayer: WeatherLayerId = 'waves'
    const hurricaneLayer: PlannedWeatherLayerId = 'hurricane'
    const request: MarineGridRequest = {
      regionKey: 'global-ocean',
      model: 'gfs',
      variable: 'waves',
      level: 'surface',
      forecastTime: '2026-08-11T12:00:00Z',
      marineVariable: 'wave_height',
    }
    const storms: TropicalCycloneOverlayMeta = {
      id: 'hurricane',
      kind: 'vector',
      provider: 'NOAA/NHC',
      label: 'Hurricane',
      available: true,
      features: [
        {
          id: 'AL012026',
          basin: 'AL',
          name: 'Sample Storm',
          lat: 22,
          lon: -70,
          windKt: 45,
          pressureHpa: 1002,
          track: [{ time: '2026-08-11T12:00:00Z', lat: 22, lon: -70, windKt: 45 }],
        },
      ],
      dataSource: 'forecast-api',
    }
    const manifest: WeatherTileManifest = {
      key: 'global:gfs:waves:surface:2026-08-11T12:00:00Z',
      variable: 'waves',
      regionKey: 'global-ocean',
      model: 'gfs',
      level: 'surface',
      forecastTime: '2026-08-11T12:00:00Z',
      unit: 'm',
      west: -180,
      east: 180,
      south: -85,
      north: 85,
      tileSize: 256,
      resolution: 0.25,
      tiles: [{ x: 0, y: 0, z: 0, west: -180, east: 180, south: -85, north: 85 }],
      createdAt: '2026-08-11T00:00:00Z',
      expiresAt: '2026-08-11T06:00:00Z',
      dataSource: 'forecast-api',
    }

    expect(MARINE_GRID_WEATHER_VARIABLES).toEqual(['waves'])
    expect(isGridWeatherVariable(wavesLayer)).toBe(true)
    expect(VECTOR_WEATHER_LAYER_IDS).toEqual(['hurricane'])
    expect(isMarineGridWeatherVariable(wavesLayer)).toBe(true)
    expect(isExtendedGridWeatherVariable(wavesLayer)).toBe(true)
    expect(isVectorWeatherLayerId(hurricaneLayer)).toBe(true)
    expect(isExtendedGridWeatherVariable(hurricaneLayer)).toBe(false)
    expect(request.marineVariable).toBe('wave_height')
    expect(storms.features[0].name).toBe('Sample Storm')
    expect(manifest.variable).toBe('waves')
  })
})
