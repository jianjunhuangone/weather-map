import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it } from 'vitest'
import BottomWeatherDetail from './BottomWeatherDetail.vue'
import type { PointWeather, PointWeatherDailyForecast } from '../../types/weather'

const componentSource = readFileSync(resolve(__dirname, 'BottomWeatherDetail.vue'), 'utf8')

type ForecastPointForTest = PointWeather & {
  forecastDays?: Array<{
    date?: string
    weatherLabel?: string
    temperatureMax?: number
    temperatureMin?: number
    precipitationProbability?: number
    precipitation?: number
    dataSource?: PointWeather['dataSource']
  }>
}

const basePoint: PointWeather = {
  regionKey: 'cn_test',
  name: '测试地点',
  lat: 31.23,
  lon: 121.47,
  temperature: 28,
  windSpeed: 4.2,
  windDirection: 'SE',
  pressure: 1008,
  rain: 0.4,
  clouds: 45,
  humidity: 68,
  observedAt: '2026-08-09T10:00:00.000Z',
}

describe('BottomWeatherDetail', () => {
  it('keeps the root fixed for lower-left docking above the timeline', () => {
    const rootBlock = componentSource.match(/\.bottom-detail-control\s*\{[^}]*\}/)?.[0] ?? ''

    expect(rootBlock).toContain('position: fixed')
    expect(rootBlock).not.toContain('position: relative')
  })

  it('uses enlarged private static card classes for desktop point forecast detail cards', () => {
    expect(componentSource).toContain('weather-card-shell')
    expect(componentSource).toContain('weather-card weather-static-card weather-metric-card')
    expect(componentSource).toContain('weather-card weather-static-card weather-forecast-card')
    expect(componentSource).toContain('weather-card weather-static-card weather-hourly-card')
    expect(componentSource).toContain('width: min(620px, calc(100vw - 32px))')
    expect(componentSource).toContain('max-height: min(430px, calc(100svh - 174px))')
    expect(componentSource).toContain('min-height: 48px')
    expect(componentSource).toContain('min-height: 82px')
    expect(componentSource).toContain('min-height: 76px')
    expect(componentSource).toContain('.weather-card-shell::after')
    expect(componentSource).not.toMatch(/\.metric-chip:hover/)
    expect(componentSource).not.toMatch(/\.forecast-day:hover/)
    expect(componentSource).not.toMatch(/\.hourly-sample:hover/)
    expect(componentSource).not.toContain('transform: scale(1.018)')
    expect(componentSource).not.toContain('.weather-card-shell:hover')
  })

  it('renders current point weather without inventing unavailable extended fields', async () => {
    const html = await renderDetail(basePoint)

    expect(html).toContain('测试地点')
    expect(html).toContain('点位预报')
    expect(html).toContain('28°C')
    expect(html).toContain('4.2 m/s 东南风')
    expect(html).not.toContain('最高')
    expect(html).not.toContain('最低')
    expect(html).not.toContain('7天趋势')
  })

  it('labels rain as point forecast detail, not the current overlay sample', async () => {
    const html = await renderDetail({
      ...basePoint,
      rain: 0,
    })

    expect(html).toContain('点位预报')
    expect(html).toContain('预报降雨')
    expect(html).toContain('0.0 mm/h')
    expect(html).not.toContain('当前图层采样')
    expect(html).not.toContain('降雨色场')
    expect(html).not.toContain('0.5 mm 降雨')
  })

  it('renders optional condition and high low temperatures when provided by the point contract', async () => {
    const html = await renderDetail({
      ...basePoint,
      weatherLabel: '多云',
      temperatureMax: 33,
      temperatureMin: 24,
      apparentTemperature: 30,
      precipitationProbability: 72,
      uvIndex: 6.4,
      sunrise: '2026-08-09T05:28:00.000Z',
      sunset: '2026-08-09T18:47:00.000Z',
      dataSource: 'forecast-api',
      isSynthetic: false,
    })

    expect(html).toContain('多云')
    expect(html).toContain('最高 33°C / 最低 24°C')
    expect(html).toContain('体感 30°C')
    expect(html).toContain('降水概率')
    expect(html).toContain('72%')
    expect(html).toContain('UV')
    expect(html).toContain('6.4')
    expect(html).toContain('日出')
    expect(html).toContain('日落')
    expect(html).toContain('真实预报')
  })

  it('renders compact 7 day point forecast trend when forecastDays are available', async () => {
    const html = await renderDetail({
      ...basePoint,
      forecastDays: [
        {
          date: '2026-08-10',
          weatherLabel: '晴',
          temperatureMax: 33,
          temperatureMin: 24,
          precipitationProbability: 0,
          dataSource: 'forecast-api',
        },
        {
          date: '2026-08-11',
          weatherLabel: 'Light rain',
          temperatureMax: 30,
          temperatureMin: 23,
          precipitationProbability: 65,
          precipitation: 3.5,
        },
      ],
    })

    expect(html).toContain('7天趋势')
    expect(html).toContain('本地日期 · 真实预报 · 最高/最低温 · 降雨')
    expect(html).toContain('晴')
    expect(html).toContain('小雨')
    expect(html).toContain('33°C / 24°C')
    expect(html).toContain('30°C / 23°C')
    expect(html).toContain('无雨')
    expect(html).toContain('降雨 3.5 mm')
    expect(html).not.toContain('当前图层采样')
    expect(html).not.toContain('降雨色场')
  })

  it('uses dailyForecast as the official 7 day source when forecastDays alias is absent', async () => {
    const dailyForecast: PointWeatherDailyForecast[] = [
      {
        date: '2026-08-12',
        weatherLabel: 'Overcast',
        temperatureMax: 29,
        temperatureMin: 21,
        precipitationProbability: 20,
        precipitationAmount: 0,
        dataSource: 'runtime-cache',
      },
    ]

    const html = await renderDetail({
      ...basePoint,
      dailyForecast,
    })

    expect(html).toContain('7天趋势')
    expect(html).toContain('本地日期 · 缓存数据 · 最高/最低温 · 降雨')
    expect(html).toContain('阴')
    expect(html).toContain('29°C / 21°C')
    expect(html).toContain('降水 20%')
  })

  it('renders compact hourly trend when hourly samples are available', async () => {
    const html = await renderDetail({
      ...basePoint,
      dataSource: 'forecast-api',
      hourlyTrend: [
        {
          time: '2026-08-10T08:00:00.000Z',
          period: 'morning',
          temperature: 25,
          precipitationProbability: 15,
          precipitationAmount: 0,
          weatherLabel: 'Clear',
          dataSource: 'forecast-api',
        },
        {
          time: '2026-08-10T12:00:00.000Z',
          period: 'noon',
          temperature: 31,
          precipitationProbability: 70,
          precipitationAmount: 2.4,
          weatherLabel: 'Rain',
          dataSource: 'forecast-api',
        },
      ],
    })

    expect(html).toContain('小时趋势')
    expect(html).toContain('本地小时 · 真实预报 · 温度 · 降雨')
    expect(html).toContain('早')
    expect(html).toContain('午')
    expect(html).toContain('25°C')
    expect(html).toContain('31°C')
    expect(html).toContain('晴')
    expect(html).toContain('雨')
    expect(html).toContain('15%')
    expect(html).toContain('2.4 mm')
  })

  it('marks synthetic point weather as estimated data without hiding values', async () => {
    const html = await renderDetail({
      ...basePoint,
      weatherLabel: '晴',
      dataSource: 'synthetic',
      isSynthetic: true,
    })

    expect(html).toContain('晴')
    expect(html).toContain('估算数据')
  })

  it('localizes defensive English weather labels before rendering them', async () => {
    const partlyCloudy = await renderDetail({
      ...basePoint,
      weatherLabel: 'Partly cloudy',
    })

    expect(partlyCloudy).toContain('局部多云')
    expect(partlyCloudy).not.toContain('Partly cloudy')

    const syntheticFallback = await renderDetail({
      ...basePoint,
      weatherLabel: 'Synthetic fallback',
      dataSource: 'synthetic',
      isSynthetic: true,
    })

    expect(syntheticFallback).toContain('估算天气')
    expect(syntheticFallback).toContain('估算数据')
    expect(syntheticFallback).not.toContain('Synthetic fallback')
  })

  it('does not expose unknown English weather labels', async () => {
    const html = await renderDetail({
      ...basePoint,
      weatherLabel: 'Fallback estimate',
      dataSource: 'static-fallback',
    })

    expect(html).toContain('备用估算')
    expect(html).toContain('备用数据')
    expect(html).not.toContain('Fallback estimate')
  })
})

function renderDetail(point: ForecastPointForTest) {
  return renderToString(createSSRApp(BottomWeatherDetail, { point }))
}
