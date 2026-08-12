// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it } from 'vitest'
import SearchControl from './SearchControl.vue'
import type { Region } from '../../types/weather'

const componentSource = readFileSync(resolve(__dirname, 'SearchControl.vue'), 'utf8')

const regions: Region[] = [
  {
    regionKey: 'cn_nanchang',
    name: '南昌',
    province: '江西',
    country: '中国',
    bbox: [115.4, 28.2, 116.2, 29],
    lat: 28.68,
    lon: 115.86,
  },
]

describe('SearchControl', () => {
  it('renders the scoped glowing search shell with accessible controls', async () => {
    const html = await renderToString(createSSRApp(SearchControl, {
      regions,
      selectedRegion: regions[0],
    }))

    expect(html).toContain('search-glow-shell')
    expect(html).toContain('search-glow-input')
    expect(html).toContain('search-glow-aura')
    expect(html).toContain('搜索筛选')
    expect(html).toContain('搜索地点')
    expect(html).toContain('打开菜单')
    expect(html).toContain('气象')
  })

  it('keeps borrowed Uiverse selectors scoped and renamed', () => {
    for (const forbidden of [
      /\.input\s*\{/,
      /\.grid\s*\{/,
      /\.white\s*\{/,
      /\.border\s*\{/,
      /\.darkBorderBg\s*\{/,
      /\.glow\s*\{/,
      /#poda\b/,
      /#main\b/,
      /#filter-icon\b/,
      /button\s*\{[^}]*--button_radius/s,
    ]) {
      expect(componentSource).not.toMatch(forbidden)
    }

    expect(componentSource).toContain('.search-glow-input')
    expect(componentSource).toContain('.search-filter-button')
  })
})
