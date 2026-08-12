import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const appTemplate = readFileSync(new URL('./App.vue', import.meta.url), 'utf8')

function componentBlock(name: string): string {
  const match = appTemplate.match(new RegExp(`<${name}[\\s\\S]*?/>`))
  return match?.[0] ?? ''
}

describe('App integration contracts', () => {
  it('wires normalized desktop performance level through settings panel and map runtime', () => {
    const weatherMap = componentBlock('WeatherMap')
    const layerSettingsPanel = componentBlock('LayerSettingsPanel')

    expect(weatherMap).toContain(':performance-level="settings.resolvedPerformanceLevel"')
    expect(layerSettingsPanel).toContain(':performance-level="settings.resolvedPerformanceLevel"')
    expect(layerSettingsPanel).toContain('@update:performance-level="settings.setPerformanceLevel"')
  })

  it('keeps global map status copy readable and encoding-safe', () => {
    expect(appTemplate).toContain('\\u6b63\\u5728\\u52a0\\u8f7d\\u5929\\u6c14\\u56fe\\u5c42')
    expect(appTemplate).toContain('\\u00b7')
    expect(appTemplate).toContain('aria-label="\u5168\u7403\u6c14\u8c61\u5730\u56fe"')
  })

  it('does not reintroduce known mojibake in shared App copy', () => {
    const mojibakeFragments = ['姝ｅ湪', '鍏ㄧ悆', '璺', '濮', '閸', '婢']

    for (const fragment of mojibakeFragments) {
      expect(appTemplate).not.toContain(fragment)
    }
  })
})
