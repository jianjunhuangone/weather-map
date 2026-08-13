// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createApp } from 'vue'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it } from 'vitest'
import type { PerformanceLevel } from '../../types/weather'
import LayerSettingsPanel from './LayerSettingsPanel.vue'

const componentSource = readFileSync(resolve(__dirname, 'LayerSettingsPanel.vue'), 'utf8')

describe('LayerSettingsPanel', () => {
  it('keeps the overlay root absolutely positioned so desktop right offsets do not push it off-screen', () => {
    const settingsControlBlock = componentSource.match(/\.settings-control\s*\{[^}]*\}/)?.[0] ?? ''

    expect(settingsControlBlock).toContain('position: absolute')
    expect(settingsControlBlock).not.toContain('position: relative')
  })

  it('uses a private card shell and settings cards without global card selectors', () => {
    expect(componentSource).toContain('settings-card-shell')
    expect(componentSource).toContain('settings-card')
    expect(componentSource).toContain('.settings-card-shell::after')
    expect(componentSource).toContain('.settings-card-shell:hover')
    expect(componentSource).toContain('.setting-group::after')
    expect(componentSource).toContain('.raster-state::after')
    expect(componentSource).not.toMatch(/\.card\s*\{/)
    expect(componentSource).not.toMatch(/\.box\s*\{/)
  })

  it('shows compact Chinese status for model, level, particles and pressure isolines', async () => {
    const html = await renderToString(createSSRApp(LayerSettingsPanel, {
      activeLayer: 'pressure',
      model: 'ecmwf',
      level: '500',
      opacity: 0.72,
      particlesEnabled: true,
      isolinesEnabled: true,
      performanceLevel: 'high',
    }))

    expect(html).toContain('气压')
    expect(html).toContain('hPa · 气压颜色场 · Open-Meteo MVP')
    expect(html).toContain('当前图层状态')
    expect(html).toContain('ECMWF预设')
    expect(html).toContain('非官方直连')
    expect(html).toContain('500 hPa')
    expect(html).toContain('粒子开')
    expect(html).toContain('等值线开')
    expect(html).toContain('等压线')
    expect(html).toContain('等压线已开启')
    expect(html).toContain('>开</strong>')
    expect(html).toContain('性能档位')
    expect(html).toContain('渲染质量 · 高')
    expect(html).toContain('aria-pressed="true"')
  })

  it('keeps temperature opacity wording tied to the color field', async () => {
    const html = await renderToString(createSSRApp(LayerSettingsPanel, {
      activeLayer: 'temperature',
      model: 'gfs',
      level: 'surface',
      opacity: 0.55,
      particlesEnabled: false,
      isolinesEnabled: false,
      performanceLevel: 'auto',
    }))

    expect(html).toContain('冷暖温度色场')
    expect(html).toContain('冷暖温度色场透明度')
    expect(html).toContain('GFS预设')
    expect(html).toContain('地面')
    expect(html).toContain('粒子关')
    expect(html).toContain('等值线关')
    for (const label of ['自动', '低', '中', '高', '极致']) {
      expect(html).toContain(`>${label}</button>`)
    }
  })

  it('shows raster-only controls for radar tiles without grid-only settings', async () => {
    const html = await renderToString(createSSRApp(LayerSettingsPanel, {
      activeLayer: 'radar',
      model: 'gfs',
      level: 'surface',
      opacity: 0.68,
      particlesEnabled: true,
      isolinesEnabled: true,
      performanceLevel: 'low',
    }))

    expect(html).toContain('雷达')
    expect(html).toContain('公开瓦片 · 瓦片图层 · 公开降水雷达瓦片')
    expect(html).toContain('瓦片透明度')
    expect(html).toContain('地图动画渲染质量')
    expect(html).toContain('渲染质量 · 低')
    expect(html).toContain('公开瓦片源')
    expect(html).toContain('无网格采样')
    expect(html).toContain('不使用粒子')
    expect(html).not.toContain('模型预设')
    expect(html).not.toContain('高度层')
    expect(html).not.toContain('等压线已开启')
  })

  it('shows raster-only controls for satellite tiles without removed-layer fallback', async () => {
    const html = await renderToString(createSSRApp(LayerSettingsPanel, {
      activeLayer: 'satellite',
      model: 'gfs',
      level: 'surface',
      opacity: 0.68,
      particlesEnabled: true,
      isolinesEnabled: true,
      performanceLevel: 'low',
    }))

    expect(html).toContain('卫星')
    expect(html).toContain('公开瓦片 · 瓦片图层 · 近实时卫星云图瓦片')
    expect(html).toContain('瓦片透明度')
    expect(html).toContain('地图动画渲染质量')
    expect(html).toContain('公开瓦片源')
    expect(html).toContain('无网格采样')
    expect(html).toContain('不使用粒子')
    expect(html).not.toContain('图层已移除')
    expect(html).not.toContain('模型预设')
    expect(html).not.toContain('高度层')
  })

  it('shows waves as a marine surface layer without pressure-height levels', async () => {
    const html = await renderToString(createSSRApp(LayerSettingsPanel, {
      activeLayer: 'waves',
      model: 'gfs',
      level: 'surface',
      opacity: 0.62,
      particlesEnabled: true,
      isolinesEnabled: false,
      performanceLevel: 'medium',
    }))

    expect(html).toContain('波浪')
    expect(html).toContain('m · 浪高色标 · 公开海浪预报/备用参考')
    expect(html).toContain('海面')
    expect(html).toContain('浪高色标透明度')
    expect(html).toContain('渲染质量 · 中')
    expect(html).toContain('海浪粒子')
    expect(html).toContain('浪高采样')
    expect(html).toContain('可显示备用参考')
    expect(html).not.toContain('850 hPa')
    expect(html).not.toContain('500 hPa')
    expect(html).not.toContain('瓦片图层状态')
  })

  it('emits the kebab-case update event for every selected performance level', async () => {
    const received: PerformanceLevel[] = []
    const host = document.createElement('div')
    document.body.appendChild(host)

    const app = createApp(LayerSettingsPanel, {
      activeLayer: 'wind',
      model: 'gfs',
      level: 'surface',
      opacity: 0.5,
      particlesEnabled: true,
      isolinesEnabled: false,
      performanceLevel: 'auto',
      'onUpdate:performance-level': (level: PerformanceLevel) => received.push(level),
    })

    app.mount(host)
    const expected: Array<{ label: string; value: PerformanceLevel }> = [
      { label: '自动', value: 'auto' },
      { label: '低', value: 'low' },
      { label: '中', value: 'medium' },
      { label: '高', value: 'high' },
      { label: '极致', value: 'ultra' },
    ]

    for (const option of expected) {
      const button = Array.from(host.querySelectorAll('.performance-segmented button')).find(
        (element) => element.textContent === option.label,
      )
      expect(button).toBeTruthy()
      button?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    }

    expect(received).toEqual(expected.map((option) => option.value))
    app.unmount()
    host.remove()
  })
})
