import { describe, expect, it } from 'vitest'
import type { Map as MapLibreMap } from 'maplibre-gl'
import {
  TileRasterOverlayController,
  rasterOverlayIds,
  type TileRasterOverlayConfig,
} from './tileRasterOverlayController'

describe('TileRasterOverlayController', () => {
  it('adds a radar raster source and layer before the first symbol layer', () => {
    const map = new MockRasterMap()
    const controller = new TileRasterOverlayController(map.asMap())

    controller.setActiveLayer('radar', radarConfig(), 0.8)

    const ids = rasterOverlayIds('radar')
    expect(map.sources.get(ids.sourceId)).toMatchObject({
      type: 'raster',
      tiles: ['https://tiles.example.test/radar/{z}/{x}/{y}.png'],
      tileSize: 256,
      minzoom: 1,
      maxzoom: 10,
    })
    expect(map.layers.get(ids.layerId)).toMatchObject({
      id: ids.layerId,
      type: 'raster',
      source: ids.sourceId,
    })
    expect(map.addedBefore.get(ids.layerId)).toBe('place-label')
    expect(map.paint.get(`${ids.layerId}:raster-opacity`)).toBeCloseTo(0.56)
    expect(controller.debugState()).toMatchObject({
      activeLayer: 'radar',
      status: 'attached',
      hasSource: true,
      hasLayer: true,
    })
  })

  it('updates opacity without rebuilding the raster source', () => {
    const map = new MockRasterMap()
    const controller = new TileRasterOverlayController(map.asMap())

    controller.setActiveLayer('radar', radarConfig(), 0.8)
    controller.setOpacity(0.5)

    const ids = rasterOverlayIds('radar')
    expect(map.addSourceCount).toBe(1)
    expect(map.removeSourceCount).toBe(0)
    expect(map.paint.get(`${ids.layerId}:raster-opacity`)).toBeCloseTo(0.35)
  })

  it('skips repeated MapLibre work when raster config and opacity are unchanged', () => {
    const map = new MockRasterMap()
    const controller = new TileRasterOverlayController(map.asMap())
    const config = radarConfig()

    controller.setActiveLayer('radar', config, 0.8)
    controller.setActiveLayer('radar', config, 0.8)
    controller.setActiveLayer('radar', { ...config, tiles: [...config.tiles] }, 0.8)

    const ids = rasterOverlayIds('radar')
    expect(map.addSourceCount).toBe(1)
    expect(map.addLayerCount).toBe(1)
    expect(map.setPaintCount).toBe(1)
    expect(map.paint.get(`${ids.layerId}:raster-opacity`)).toBeCloseTo(0.56)
  })

  it('replaces the source when switching between radar and satellite metadata', () => {
    const map = new MockRasterMap()
    const controller = new TileRasterOverlayController(map.asMap())

    controller.setActiveLayer('radar', radarConfig(), 1)
    controller.setActiveLayer('satellite', satelliteConfig(), 1)

    expect(map.sources.has(rasterOverlayIds('radar').sourceId)).toBe(false)
    expect(map.layers.has(rasterOverlayIds('radar').layerId)).toBe(false)
    expect(map.sources.has(rasterOverlayIds('satellite').sourceId)).toBe(true)

    controller.setActiveLayer('satellite', { ...satelliteConfig(), tiles: ['https://tiles.example.test/sat-b/{z}/{x}/{y}.jpg'] }, 1)

    expect(map.removeSourceCount).toBe(2)
    expect(map.sources.get(rasterOverlayIds('satellite').sourceId)).toMatchObject({
      tiles: ['https://tiles.example.test/sat-b/{z}/{x}/{y}.jpg'],
    })
  })

  it('attaches satellite raster overlays as normal runtime layers', () => {
    const map = new MockRasterMap()
    const controller = new TileRasterOverlayController(map.asMap())

    controller.setActiveLayer('satellite', { tiles: ['https://tiles.example.test/satellite/{z}/{x}/{y}.jpg'] }, 1)

    expect(controller.debugState()).toMatchObject({
      activeLayer: 'satellite',
      status: 'attached',
      hasSource: true,
      hasLayer: true,
    })
  })

  it('clears raster layers for non-raster active layers and missing configs', () => {
    const map = new MockRasterMap()
    const controller = new TileRasterOverlayController(map.asMap())

    controller.setActiveLayer('radar', radarConfig(), 1)
    controller.setActiveLayer('wind', null, 1)

    expect(controller.debugState()).toMatchObject({ activeLayer: null, status: 'idle' })
    expect(map.sources.size).toBe(0)
    expect(map.layers.has(rasterOverlayIds('radar').layerId)).toBe(false)

    controller.setActiveLayer('radar', null, 1)

    expect(controller.debugState()).toMatchObject({
      activeLayer: 'radar',
      status: 'missing-config',
      hasSource: false,
      hasLayer: false,
    })
  })

  it('captures attach errors without throwing or clearing the base map style', () => {
    const map = new MockRasterMap({ throwOnAddLayer: true })
    const controller = new TileRasterOverlayController(map.asMap())

    expect(() => controller.setActiveLayer('radar', radarConfig(), 1)).not.toThrow()
    expect(controller.debugState()).toMatchObject({
      activeLayer: 'radar',
      status: 'error',
      hasLayer: false,
    })
    expect(map.styleLayerIds()).toEqual(['background', 'water', 'place-label'])
  })
})

function radarConfig(): TileRasterOverlayConfig {
  return {
    tiles: ['https://tiles.example.test/radar/{z}/{x}/{y}.png'],
    tileSize: 256,
    minzoom: 1,
    maxzoom: 10,
    opacity: 0.7,
  }
}

function satelliteConfig(): TileRasterOverlayConfig {
  return {
    tiles: ['https://tiles.example.test/satellite/{z}/{x}/{y}.jpg'],
    tileSize: 512,
    opacity: 0.6,
  }
}

class MockRasterMap {
  readonly sources = new Map<string, unknown>()
  readonly layers = new Map<string, unknown>()
  readonly paint = new Map<string, unknown>()
  readonly addedBefore = new Map<string, string | undefined>()
  addSourceCount = 0
  addLayerCount = 0
  removeSourceCount = 0
  setPaintCount = 0
  private readonly options: { throwOnAddLayer?: boolean }

  private readonly styleLayers: Array<{ id: string; type: string }> = [
    { id: 'background', type: 'background' },
    { id: 'water', type: 'fill' },
    { id: 'place-label', type: 'symbol' },
  ]

  constructor(options: { throwOnAddLayer?: boolean } = {}) {
    this.options = options
  }

  asMap(): MapLibreMap {
    return this as unknown as MapLibreMap
  }

  getSource(id: string): unknown {
    return this.sources.get(id)
  }

  addSource(id: string, source: unknown): void {
    this.addSourceCount += 1
    this.sources.set(id, source)
  }

  removeSource(id: string): void {
    this.removeSourceCount += 1
    this.sources.delete(id)
  }

  getLayer(id: string): unknown {
    return this.layers.get(id)
  }

  addLayer(layer: { id: string; type: string }, beforeId?: string): void {
    if (this.options.throwOnAddLayer) throw new Error('style is not ready')
    this.addLayerCount += 1
    this.layers.set(layer.id, layer)
    this.addedBefore.set(layer.id, beforeId)
    const insertIndex = beforeId ? this.styleLayers.findIndex((styleLayer) => styleLayer.id === beforeId) : -1
    const nextLayer = { id: layer.id, type: layer.type }
    if (insertIndex >= 0) {
      this.styleLayers.splice(insertIndex, 0, nextLayer)
    } else {
      this.styleLayers.push(nextLayer)
    }
  }

  removeLayer(id: string): void {
    this.layers.delete(id)
    const index = this.styleLayers.findIndex((layer) => layer.id === id)
    if (index >= 0) this.styleLayers.splice(index, 1)
  }

  setPaintProperty(layerId: string, property: string, value: unknown): void {
    this.setPaintCount += 1
    this.paint.set(`${layerId}:${property}`, value)
  }

  getStyle(): { layers: Array<{ id: string; type: string }> } {
    return { layers: this.styleLayers }
  }

  styleLayerIds(): string[] {
    return this.styleLayers.map((layer) => layer.id)
  }
}
