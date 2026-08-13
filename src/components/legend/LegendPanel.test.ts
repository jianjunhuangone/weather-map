import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it } from 'vitest'
import LegendPanel from './LegendPanel.vue'
import type { PlannedWeatherLayerId, WeatherVariable } from '../../types/weather'

describe('LegendPanel', () => {
  it.each([
    ['rain', '降雨', 'mm/h', ['0', '1', '3', '5', '10', '20', '50']],
    ['clouds', '云量', '%', ['0', '20', '40', '60', '80', '100']],
    ['pressure', '气压', 'hPa', ['960', '980', '1000', '1020', '1040']],
  ] satisfies Array<[WeatherVariable, string, string, string[]]>)(
    'renders scalar color-field legend for %s',
    async (layer, label, unit, ticks) => {
      const html = await renderLegend(layer)

      expect(html).toContain(label)
      expect(html).toContain(`${unit} · 实时色标`)
      expect(html).toContain('颜色场')
      expect(html).toContain(`${label}颜色场，单位${unit}`)
      for (const tick of ticks) expect(html).toContain(`>${tick}</span>`)
    },
  )

  it('renders temperature as a cold-to-warm scale with Celsius ticks', async () => {
    const html = await renderLegend('temperature')

    expect(html).toContain('温度')
    expect(html).toContain('°C · 实时色标')
    expect(html).toContain('冷暖色标')
    expect(html).toContain('低温冷色')
    expect(html).toContain('温和')
    expect(html).toContain('高温暖色')
    expect(html).toContain('温度冷暖色场，低温为蓝紫冷色，中间为浅色，高温为橙红暖色，单位°C')
    for (const tick of ['-40', '-30', '-20', '-10', '0', '10', '20', '30', '40']) {
      expect(html).toContain(`>${tick}</span>`)
    }
  })

  it('renders wind as a wind-speed color scale', async () => {
    const html = await renderLegend('wind')

    expect(html).toContain('风速色标')
    expect(html).toContain('风场颜色场，单位m/s')
    for (const tick of ['0', '2', '4', '6', '10', '15', '20', '30']) {
      expect(html).toContain(`>${tick}</span>`)
    }
  })

  it('renders waves as a wave-height color scale with marine ticks', async () => {
    const html = await renderLegend('waves')

    expect(html).toContain('波浪')
    expect(html).toContain('m · 实时色标')
    expect(html).toContain('浪高色标')
    expect(html).toContain('波浪浪高色标，单位m')
    expect(html).toContain('暂无海浪数据')
    for (const tick of ['0', '1', '2', '4', '6', '9', '12']) {
      expect(html).toContain(`>${tick}</span>`)
    }
  })

  it('renders waves sample as wave height without using fallback zero values', async () => {
    const html = await renderToString(createSSRApp(LegendPanel, {
      layer: 'waves',
      sample: {
        variable: 'waves',
        label: '波浪',
        unit: 'm',
        value: 2.36,
        formatted: '2.4 m 浪高',
        lat: 31,
        lon: 122,
      },
    }))

    expect(html).toContain('2.4 m 浪高')
    expect(html).not.toContain('暂无海浪数据')
  })

  it('hides synthetic waves fallback values in the legend', async () => {
    const html = await renderToString(createSSRApp(LegendPanel, {
      layer: 'waves',
      sample: {
        variable: 'waves',
        label: '波浪',
        unit: 'm',
        value: 1.5,
        formatted: '1.5 m 浪高',
        lat: 28,
        lon: 116,
        dataSource: 'synthetic',
        isSynthetic: true,
      },
    }))

    expect(html).toContain('暂无海浪数据')
    expect(html).not.toContain('1.5 m 浪高')
  })

  it('renders marine waves fallback samples while marking them as backup data', async () => {
    const html = await renderToString(createSSRApp(LegendPanel, {
      layer: 'waves',
      sample: {
        variable: 'waves',
        label: '波浪',
        unit: 'm',
        value: 1.5,
        formatted: '1.5 m 浪高',
        lat: 28,
        lon: 116,
        dataSource: 'fallback',
      },
    }))

    expect(html).toContain('1.5 m 备用参考')
    expect(html).not.toContain('暂无海浪数据')
  })

  it('still hides unavailable waves values in the legend', async () => {
    const html = await renderToString(createSSRApp(LegendPanel, {
      layer: 'waves',
      sample: {
        variable: 'waves',
        label: '波浪',
        unit: 'm',
        value: 1.5,
        formatted: '1.5 m 浪高',
        lat: 28,
        lon: 116,
        dataSource: 'unavailable',
        unavailable: true,
      },
    }))

    expect(html).toContain('暂无海浪数据')
    expect(html).not.toContain('1.5 m')
  })

  it('renders raster layers as public tiles without fake grid values', async () => {
    const html = await renderLegend('radar')

    expect(html).toContain('雷达')
    expect(html).toContain('公开瓦片 · 瓦片源')
    expect(html).toContain('公开降水雷达瓦片')
    expect(html).toContain('无网格采样')
    expect(html).not.toContain('实时色标')
    expect(html).not.toContain('>0</span>')
    expect(html).not.toContain('暂无数值')
  })

  it('renders satellite raster legend as public tiles without fake grid values', async () => {
    const html = await renderLegend('satellite')

    expect(html).toContain('卫星')
    expect(html).toContain('公开瓦片 · 瓦片源')
    expect(html).toContain('近实时卫星云图瓦片')
    expect(html).toContain('无网格采样')
    expect(html).not.toContain('图层已移除')
    expect(html).not.toContain('实时色标')
    expect(html).not.toContain('>0</span>')
  })
})

function renderLegend(layer: PlannedWeatherLayerId | 'satellite') {
  return renderToString(createSSRApp(LegendPanel, { layer, sample: null }))
}
