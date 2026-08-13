import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it } from 'vitest'
import WeatherPicker from './WeatherPicker.vue'
import type { SampledWeatherValue, WeatherDataSource } from '../../types/weather'

type WaveSample = Omit<SampledWeatherValue, 'variable'> & {
  variable: 'waves'
  dataSource?: WeatherDataSource
  isSynthetic?: boolean
  unavailable?: boolean
}

describe('WeatherPicker', () => {
  it('labels rain readout as the current overlay sample rather than point forecast', async () => {
    const sample: SampledWeatherValue = {
      variable: 'rain',
      label: '降雨',
      unit: 'mm',
      value: 0.5,
      formatted: '0.5 mm 降雨',
      lat: 38.83,
      lon: -143.92,
    }

    const html = await renderToString(createSSRApp(WeatherPicker, { sample }))

    expect(html).toContain('当前图层采样')
    expect(html).toContain('0.5 mm 降雨')
    expect(html).toContain('降雨色场')
    expect(html).toContain('38.83, -143.92')
    expect(html).not.toContain('点位预报')
    expect(html).not.toContain('预报降雨')
  })

  it('shows tile layers as unsampled raster state without fake values', async () => {
    const sample = {
      variable: 'rain',
      label: '雷达',
      unit: 'tile',
      value: 0,
      formatted: '瓦片图层',
      lat: 38.83,
      lon: -143.92,
    } satisfies SampledWeatherValue

    const html = await renderToString(createSSRApp(WeatherPicker, { sample }))

    expect(html).toContain('瓦片图层')
    expect(html).toContain('无网格采样')
    expect(html).toContain('38.83, -143.92')
    expect(html).not.toContain('0 tile')
    expect(html).not.toContain('0 mm')
    expect(html).not.toContain('雷达色场')
  })

  it('formats waves samples as wave height', async () => {
    const sample = {
      variable: 'waves',
      label: '波浪',
      unit: 'm',
      value: 1.84,
      formatted: '1.8 m 浪高',
      lat: 30.12,
      lon: 124.56,
    } satisfies WaveSample

    const html = await renderToString(createSSRApp(WeatherPicker, { sample }))

    expect(html).toContain('当前图层采样')
    expect(html).toContain('1.8 m')
    expect(html).toContain('浪高')
    expect(html).toContain('30.12, 124.56')
  })

  it('shows unavailable text for waves noData instead of a fake zero height', async () => {
    const sample = {
      variable: 'waves',
      label: '波浪',
      unit: 'm',
      value: Number.NaN,
      formatted: '0.0 m 浪高',
      lat: 30.12,
      lon: 124.56,
    } satisfies WaveSample

    const html = await renderToString(createSSRApp(WeatherPicker, { sample }))

    expect(html).toContain('暂无海浪数据')
    expect(html).toContain('暂无实时海浪数据')
    expect(html).not.toContain('0.0 m')
  })

  it('labels synthetic waves fallback as backup reference without hiding finite values', async () => {
    const sample = {
      variable: 'waves',
      label: '波浪',
      unit: 'm',
      value: 1.5,
      formatted: '1.5 m 浪高',
      lat: 28.23,
      lon: 115.86,
      dataSource: 'synthetic',
      isSynthetic: true,
    } satisfies WaveSample

    const html = await renderToString(createSSRApp(WeatherPicker, { sample }))

    expect(html).toContain('1.5 m')
    expect(html).toContain('备用海浪参考 · 非实时')
    expect(html).not.toContain('暂无海浪数据')
    expect(html).not.toContain('浪高 ·')
  })

  it('labels static fallback waves as backup reference', async () => {
    const sample = {
      variable: 'waves',
      label: '波浪',
      unit: 'm',
      value: 2.1,
      formatted: '2.1 m 浪高',
      lat: 28.23,
      lon: 115.86,
      dataSource: 'static-fallback',
    } satisfies WaveSample

    const html = await renderToString(createSSRApp(WeatherPicker, { sample }))

    expect(html).toContain('2.1 m')
    expect(html).toContain('备用海浪参考 · 非实时')
    expect(html).not.toContain('暂无海浪数据')
  })

  it('does not present unavailable waves fallback as real wave height', async () => {
    const sample = {
      variable: 'waves',
      label: '波浪',
      unit: 'm',
      value: 1.5,
      formatted: '1.5 m 浪高',
      lat: 28.23,
      lon: 115.86,
      dataSource: 'unavailable',
      unavailable: true,
    } satisfies WaveSample

    const html = await renderToString(createSSRApp(WeatherPicker, { sample }))

    expect(html).toContain('暂无海浪数据')
    expect(html).toContain('暂无实时海浪数据')
    expect(html).not.toContain('1.5 m')
  })
})
