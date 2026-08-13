import type { Map, RasterLayerSpecification, RasterSourceSpecification } from 'maplibre-gl'

export type RasterWeatherLayer = 'radar' | 'satellite'

export interface TileRasterOverlayConfig {
  tiles: string[]
  tileSize?: number
  minzoom?: number
  maxzoom?: number
  bounds?: [number, number, number, number]
  scheme?: 'xyz' | 'tms'
  attribution?: string
  opacity?: number
  quality?: {
    providerApproved?: boolean
    swathRiskAccepted?: boolean
    sourceMode?: 'near-real-time' | 'seamless-fallback'
    fallbackLayerId?: string
  }
}

export interface TileRasterOverlayDebugState {
  activeLayer: RasterWeatherLayer | null
  status: 'idle' | 'missing-config' | 'attached' | 'error'
  sourceId: string
  layerId: string
  hasSource: boolean
  hasLayer: boolean
  opacity: number
  error: string
}

export function isRasterWeatherLayer(layer: unknown): layer is RasterWeatherLayer {
  return layer === 'radar' || layer === 'satellite'
}

export function rasterOverlayIds(layer: RasterWeatherLayer): { sourceId: string; layerId: string } {
  return {
    sourceId: `weather-${layer}-raster-source`,
    layerId: `weather-${layer}-raster`,
  }
}

export class TileRasterOverlayController {
  private readonly map: Map
  private activeLayer: RasterWeatherLayer | null = null
  private activeConfig: TileRasterOverlayConfig | null = null
  private activeConfigSignature = ''
  private opacity = 1
  private appliedOpacity: number | null = null
  private status: TileRasterOverlayDebugState['status'] = 'idle'
  private error = ''

  constructor(map: Map) {
    this.map = map
  }

  setActiveLayer(layer: unknown, config: TileRasterOverlayConfig | null | undefined, opacity: number): void {
    const nextOpacity = clampOpacity(opacity)

    if (!isRasterWeatherLayer(layer)) {
      this.clear()
      return
    }

    this.opacity = nextOpacity

    if (!config || config.tiles.length === 0) {
      this.clear()
      this.activeLayer = layer
      this.activeConfig = null
      this.status = 'missing-config'
      return
    }

    const nextConfigSignature = configSignature(config)
    const nextIds = rasterOverlayIds(layer)
    const hasCurrentOverlay = Boolean(this.map.getSource(nextIds.sourceId) && this.map.getLayer(nextIds.layerId))
    const nextEffectiveOpacity = effectiveOpacityFor(layer, config, nextOpacity)

    if (
      this.activeLayer === layer &&
      this.activeConfigSignature === nextConfigSignature &&
      hasCurrentOverlay
    ) {
      this.activeConfig = config
      if (this.appliedOpacity !== nextEffectiveOpacity) {
        this.map.setPaintProperty(nextIds.layerId, 'raster-opacity', nextEffectiveOpacity)
        this.appliedOpacity = nextEffectiveOpacity
      }
      this.status = 'attached'
      this.error = ''
      return
    }

    if (this.activeLayer && (this.activeLayer !== layer || this.activeConfigSignature !== nextConfigSignature)) {
      this.removeOverlay(this.activeLayer)
    }

    this.activeLayer = layer
    this.activeConfig = config
    this.activeConfigSignature = nextConfigSignature
    this.attach()
  }

  setOpacity(opacity: number): void {
    this.opacity = clampOpacity(opacity)
    if (!this.activeLayer || !this.map.getLayer(this.ids.layerId)) return
    const nextOpacity = this.effectiveOpacity()
    if (this.appliedOpacity === nextOpacity) return
    this.map.setPaintProperty(this.ids.layerId, 'raster-opacity', nextOpacity)
    this.appliedOpacity = nextOpacity
  }

  syncMapStyle(): void {
    if (!this.activeLayer || !this.activeConfig) return
    this.attach()
  }

  clear(): void {
    if (this.activeLayer) {
      this.removeOverlay(this.activeLayer)
    } else {
      this.removeOverlay('radar')
      removeRasterOverlay(this.map, 'satellite')
    }

    this.activeLayer = null
    this.activeConfig = null
    this.activeConfigSignature = ''
    this.status = 'idle'
    this.error = ''
  }

  dispose(): void {
    this.clear()
  }

  debugState(): TileRasterOverlayDebugState {
    return {
      activeLayer: this.activeLayer,
      status: this.status,
      sourceId: this.ids.sourceId,
      layerId: this.ids.layerId,
      hasSource: Boolean(this.map.getSource(this.ids.sourceId)),
      hasLayer: Boolean(this.map.getLayer(this.ids.layerId)),
      opacity: this.effectiveOpacity(),
      error: this.error,
    }
  }

  private attach(): void {
    if (!this.activeLayer || !this.activeConfig) return

    try {
      const { sourceId, layerId } = this.ids

      if (!this.map.getSource(sourceId)) {
        this.map.addSource(sourceId, this.sourceSpec(this.activeConfig))
      }

      if (!this.map.getLayer(layerId)) {
        this.map.addLayer(this.layerSpec(layerId, sourceId), firstSymbolLayerId(this.map))
      }

      const nextOpacity = this.effectiveOpacity()
      if (this.appliedOpacity !== nextOpacity) {
        this.map.setPaintProperty(layerId, 'raster-opacity', nextOpacity)
        this.appliedOpacity = nextOpacity
      }
      this.status = 'attached'
      this.error = ''
    } catch (error) {
      this.status = 'error'
      this.error = error instanceof Error ? error.message : String(error)
    }
  }

  private removeOverlay(layer: RasterWeatherLayer): void {
    removeRasterOverlay(this.map, layer)

    if (this.activeLayer === layer) {
      this.appliedOpacity = null
    }
  }

  private sourceSpec(config: TileRasterOverlayConfig): RasterSourceSpecification {
    const source: RasterSourceSpecification = {
      type: 'raster',
      tiles: [...config.tiles],
      tileSize: config.tileSize ?? 256,
    }

    if (config.minzoom !== undefined) source.minzoom = config.minzoom
    if (config.maxzoom !== undefined) source.maxzoom = config.maxzoom
    if (config.bounds !== undefined) source.bounds = config.bounds
    if (config.scheme !== undefined) source.scheme = config.scheme
    if (config.attribution !== undefined) source.attribution = config.attribution

    return source
  }

  private layerSpec(layerId: string, sourceId: string): RasterLayerSpecification {
    return {
      id: layerId,
      type: 'raster',
      source: sourceId,
      paint: {
        'raster-opacity': this.effectiveOpacity(),
        'raster-fade-duration': 0,
      },
    }
  }

  private effectiveOpacity(): number {
    return effectiveOpacityFor(this.activeLayer, this.activeConfig, this.opacity)
  }

  private get ids(): { sourceId: string; layerId: string } {
    return rasterOverlayIds(this.activeLayer ?? 'radar')
  }
}

function removeRasterOverlay(map: Map, layer: string): void {
  const sourceId = `weather-${layer}-raster-source`
  const layerId = `weather-${layer}-raster`

  if (map.getLayer(layerId)) {
    map.removeLayer(layerId)
  }

  if (map.getSource(sourceId)) {
    map.removeSource(sourceId)
  }
}

function firstSymbolLayerId(map: Map): string | undefined {
  return map.getStyle().layers?.find((layer) => layer.type === 'symbol')?.id
}

function defaultOpacity(layer: RasterWeatherLayer | null): number {
  if (layer === 'satellite') return 0.62
  return 0.72
}

function effectiveOpacityFor(layer: RasterWeatherLayer | null, config: TileRasterOverlayConfig | null, opacity: number): number {
  return clampOpacity(opacity * (config?.opacity ?? defaultOpacity(layer)))
}

function clampOpacity(value: number): number {
  return Math.max(0, Math.min(1, Number.isFinite(value) ? value : 1))
}

function configSignature(config: TileRasterOverlayConfig): string {
  return JSON.stringify({
    tiles: config.tiles,
    tileSize: config.tileSize ?? 256,
    minzoom: config.minzoom ?? null,
    maxzoom: config.maxzoom ?? null,
    bounds: config.bounds ?? null,
    scheme: config.scheme ?? 'xyz',
    attribution: config.attribution ?? '',
    opacity: config.opacity ?? null,
  })
}
