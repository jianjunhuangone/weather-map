import { readFileSync } from 'node:fs'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import type { PerformanceLevel } from '../types/weather'
import { useSettingsStore } from './settingsStore'

const settingsStoreSource = readFileSync(new URL('./settingsStore.ts', import.meta.url), 'utf8')

describe('settings store layer contracts', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('keeps grid layers available through the active grid getter', () => {
    const store = useSettingsStore()

    store.setActiveLayer('temperature')

    expect(store.activeLayer).toBe('temperature')
    expect(store.resolvedActiveLayer).toBe('temperature')
    expect(store.activeLayerKind).toBe('grid')
    expect(store.activeGridLayer).toBe('temperature')
    expect(store.activeRasterLayer).toBeNull()
    expect(store.isActiveGridLayer).toBe(true)
    expect(store.isActiveRasterLayer).toBe(false)
  })

  it('uses readable Chinese labels for layers, levels and performance levels', () => {
    const store = useSettingsStore()
    const expectedLayerLabels = {
      wind: '\u98ce\u573a',
      temperature: '\u6e29\u5ea6',
      rain: '\u964d\u96e8',
      clouds: '\u4e91\u91cf',
      pressure: '\u6c14\u538b',
      waves: '\u6d6a\u9ad8',
      radar: '\u96f7\u8fbe',
      satellite: '\u536b\u661f',
    } as const

    for (const [layer, label] of Object.entries(expectedLayerLabels)) {
      store.setActiveLayer(layer)
      expect(store.activeLayerLabel).toBe(label)
    }

    store.setLevel('surface')
    expect(store.levelLabel).toBe('\u5730\u9762')
    store.setLevel('850')
    expect(store.levelLabel).toBe('850 hPa')
    store.setLevel('500')
    expect(store.levelLabel).toBe('500 hPa')

    const expectedPerformanceLabels = {
      auto: '\u81ea\u52a8',
      low: '\u4f4e',
      medium: '\u4e2d',
      high: '\u9ad8',
      ultra: '\u6781\u81f4',
    } as const
    for (const [level, label] of Object.entries(expectedPerformanceLabels) as Array<[PerformanceLevel, string]>) {
      store.setPerformanceLevel(level)
      expect(store.performanceLevelLabel).toBe(label)
    }
  })

  it('activates waves as a runtime grid layer with a marine opacity default', () => {
    const store = useSettingsStore()

    store.setActiveLayer('waves')

    expect(store.activeLayer).toBe('waves')
    expect(store.activeLayerKind).toBe('grid')
    expect(store.activeGridLayer).toBe('waves')
    expect(store.activeRasterLayer).toBeNull()
    expect(store.activeLayerLabel).toBe('\u6d6a\u9ad8')
    expect(store.activeOpacity).toBe(0.72)
    expect(store.activeGridLevel).toBe('surface')
    expect(store.activeLevelLabel).toBe('\u5730\u9762')
  })

  it('keeps marine waves on the surface contract even when the generic level selector is aloft', () => {
    const store = useSettingsStore()

    store.setLevel('850')
    store.setActiveLayer('waves')

    expect(store.resolvedLevel).toBe('850')
    expect(store.levelLabel).toBe('850 hPa')
    expect(store.activeGridLayer).toBe('waves')
    expect(store.activeGridLevel).toBe('surface')
    expect(store.activeLevelLabel).toBe('\u5730\u9762')
  })

  it('keeps pressure selectable as a runtime grid layer for pressure color bands and isolines', () => {
    const store = useSettingsStore()

    store.setActiveLayer('pressure')

    expect(store.activeLayer).toBe('pressure')
    expect(store.resolvedActiveLayer).toBe('pressure')
    expect(store.activeLayerKind).toBe('grid')
    expect(store.activeGridLayer).toBe('pressure')
    expect(store.activeRasterLayer).toBeNull()
    expect(store.activeLayerLabel).toBe('\u6c14\u538b')
    expect(store.activeOpacity).toBe(0.48)
  })

  it('accepts raster tile layers without pretending they are grid variables', () => {
    const store = useSettingsStore()

    store.setActiveLayer('radar')
    store.setActiveOpacity(0.83)

    expect(store.activeLayer).toBe('radar')
    expect(store.activeLayerKind).toBe('raster')
    expect(store.activeGridLayer).toBeNull()
    expect(store.activeRasterLayer).toBe('radar')
    expect(store.isActiveGridLayer).toBe(false)
    expect(store.isActiveRasterLayer).toBe(true)
    expect(store.activeOpacity).toBe(0.83)

    store.setActiveLayer('satellite')

    expect(store.activeLayer).toBe('satellite')
    expect(store.resolvedActiveLayer).toBe('satellite')
    expect(store.activeLayerKind).toBe('raster')
    expect(store.activeRasterLayer).toBe('satellite')
    expect(store.activeLayerLabel).toBe('\u536b\u661f')
    expect(store.activeOpacity).toBe(0.68)
  })

  it('preserves directly hydrated satellite state as a legal runtime layer', () => {
    const store = useSettingsStore()

    store.$patch({ activeLayer: 'satellite' })

    expect(store.activeLayer).toBe('satellite')
    expect(store.resolvedActiveLayer).toBe('satellite')
    expect(store.activeLayerKind).toBe('raster')
    expect(store.activeGridLayer).toBeNull()
    expect(store.activeRasterLayer).toBe('satellite')
  })

  it('normalizes corrupt persisted settings before exposing status labels', () => {
    const store = useSettingsStore()

    store.$patch({
      activeLayer: '\u95c4\u5d79\u6d3c',
      model: 'GFS',
      level: '\u9366\u4f34\u6f30',
      performanceLevel: '\u6942',
    })

    expect(store.resolvedActiveLayer).toBe('radar')
    expect(store.activeLayerLabel).toBe('\u96f7\u8fbe')
    expect(store.resolvedModel).toBe('gfs')
    expect(store.resolvedLevel).toBe('surface')
    expect(store.levelLabel).toBe('\u5730\u9762')
    expect(store.resolvedPerformanceLevel).toBe('auto')
    expect(store.performanceLevelLabel).toBe('\u81ea\u52a8')
  })

  it('defaults desktop performance tuning to auto and lets UI choose a level', () => {
    const store = useSettingsStore()

    expect(store.performanceLevel).toBe('auto')
    expect(store.performanceLevelLabel).toBe('\u81ea\u52a8')

    store.setPerformanceLevel('high')

    expect(store.performanceLevel).toBe('high')
    expect(store.performanceLevelLabel).toBe('\u9ad8')
    expect(store.activeLayer).toBe('wind')
    expect(store.activeGridLayer).toBe('wind')
  })

  it('does not reintroduce mojibake in shared store labels', () => {
    const forbiddenFragments = ['鍗', '闆疯揪', '椋', '娓', '浣?', 'Auto', 'High']

    for (const fragment of forbiddenFragments) {
      expect(settingsStoreSource).not.toContain(fragment)
    }
  })
})
