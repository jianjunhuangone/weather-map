import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const files = [
  resolve(__dirname, 'search/SearchControl.vue'),
  resolve(__dirname, 'popup/BottomWeatherDetail.vue'),
  resolve(__dirname, 'layer-settings/LayerSettingsPanel.vue'),
  resolve(__dirname, 'legend/LegendPanel.vue'),
  resolve(__dirname, '../style.css'),
]

describe('scoped Uiverse-inspired UI styles', () => {
  it('does not copy global Uiverse selectors into app or component styles', () => {
    const source = files.map((file) => readFileSync(file, 'utf8')).join('\n')

    for (const forbidden of [
      /\.card\s*\{/,
      /\.background\s*\{/,
      /\.logo\s*\{/,
      /\.box\s*\{/,
      /\.icon\s*\{/,
      /\.input\s*\{/,
      /\.grid\s*\{/,
      /\.white\s*\{/,
      /\.border\s*\{/,
      /\.darkBorderBg\s*\{/,
      /\.glow\s*\{/,
      /#poda\b/,
      /#main\b/,
      /#filter-icon\b/,
      /--button_radius/,
      /button_top/,
    ]) {
      expect(source).not.toMatch(forbidden)
    }
  })

  it('uses private glowing search and card-like weather panel effects', () => {
    const search = readFileSync(resolve(__dirname, 'search/SearchControl.vue'), 'utf8')
    const detail = readFileSync(resolve(__dirname, 'popup/BottomWeatherDetail.vue'), 'utf8')
    const settings = readFileSync(resolve(__dirname, 'layer-settings/LayerSettingsPanel.vue'), 'utf8')
    const legend = readFileSync(resolve(__dirname, 'legend/LegendPanel.vue'), 'utf8')

    expect(search).toContain('.search-glow-input')
    expect(search).toContain('.search-glow-ring::before')
    expect(search).toContain('search-result-card')
    expect(search).toContain('.result-row::after')
    expect(detail).toContain('weather-card weather-static-card weather-metric-card')
    expect(detail).toContain('weather-card weather-static-card weather-forecast-card')
    expect(detail).toContain('weather-card weather-static-card weather-hourly-card')
    expect(detail).toContain('weather-card-shell')
    expect(detail).toContain('.weather-card-shell::after')
    expect(detail).toContain('.metric-chip::after')
    expect(detail).not.toMatch(/\.metric-chip:hover/)
    expect(detail).not.toMatch(/\.forecast-day:hover/)
    expect(detail).not.toMatch(/\.hourly-sample:hover/)
    expect(detail).not.toContain('.weather-card-shell:hover')
    expect(settings).toContain('settings-card')
    expect(settings).toContain('settings-card-shell')
    expect(settings).toContain('.settings-card-shell::after')
    expect(settings).toContain('.setting-group::after')
    expect(settings).toContain('.status-row span::before')
    expect(legend).toContain('legend-card')
    expect(legend).toContain('.legend-card::after')
    expect(legend).toContain('.raster-legend-state::after')
    expect(`${search}\n${detail}\n${settings}\n${legend}`).toContain('transform: scale')
  })
})
