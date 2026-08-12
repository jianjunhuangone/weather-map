import type { GeoJSONSource } from 'maplibre-gl'
import type { ScalarWeatherGrid, WeatherGrid } from '../../types/weather'
import { createPressureContourGeoJson } from '../core/pressureContours'
import { isWindGrid } from '../core/validation'
import { ScalarFieldLayer } from './ScalarFieldLayer'
import type { WeatherRenderContext } from './BaseWeatherLayer'

interface PressureContourResponse {
  id: number
  geojson: GeoJSON.FeatureCollection
}

interface PressureContourRequest {
  id: number
  data: number[]
  meta: ScalarWeatherGrid['meta']
  interval: number
}

export function createPressureContourRequest(
  id: number,
  grid: ScalarWeatherGrid,
  interval: number,
): PressureContourRequest {
  return {
    id,
    data: Array.from(grid.data),
    meta: { ...grid.meta },
    interval,
  }
}

export class PressureLayer extends ScalarFieldLayer {
  private readonly sourceId = 'weather-pressure-isolines'
  private readonly haloLayerId = 'weather-pressure-isolines-halo'
  private readonly layerId = 'weather-pressure-isolines'
  private readonly labelLayerId = 'weather-pressure-isolines-labels'
  private worker: Worker | null = null
  private requestId = 0
  private fallbackTimer = 0
  private attachRetryTimer = 0
  private isolinesEnabled = true
  private contours: GeoJSON.FeatureCollection | null = null
  private contourStatus: 'idle' | 'pending' | 'worker' | 'fallback' | 'error' = 'idle'
  private attachStatus: 'idle' | 'attached' | 'retrying' | 'error' = 'idle'
  private attachError = ''

  constructor(context: WeatherRenderContext) {
    super('pressure', context)
  }

  override loadData(data: WeatherGrid): void {
    if (isWindGrid(data)) return
    super.loadData(data)
    this.requestContours(data)
  }

  override setOpacity(value: number): void {
    super.setOpacity(value)
    this.updateLineOpacity()
  }

  override setVisible(visible: boolean): void {
    super.setVisible(visible)
    if (visible) this.tryAttachContours()
    this.updateLineVisibility()
  }

  setIsolinesEnabled(enabled: boolean): void {
    this.isolinesEnabled = enabled
    if (enabled) this.tryAttachContours()
    this.updateLineVisibility()
  }

  override debugState(): ReturnType<ScalarFieldLayer['debugState']> & {
    isolinesEnabled: boolean
    contourStatus: 'idle' | 'pending' | 'worker' | 'fallback' | 'error'
    contourFeatureCount: number
    contourAttachStatus: 'idle' | 'attached' | 'retrying' | 'error'
    contourAttachError: string
    contourLayers: { halo: boolean; line: boolean; labels: boolean }
  } {
    return {
      ...super.debugState(),
      isolinesEnabled: this.isolinesEnabled,
      contourStatus: this.contourStatus,
      contourFeatureCount: this.contours?.features.length ?? 0,
      contourAttachStatus: this.attachStatus,
      contourAttachError: this.attachError,
      contourLayers: {
        halo: Boolean(this.context.map.getLayer(this.haloLayerId)),
        line: Boolean(this.context.map.getLayer(this.layerId)),
        labels: Boolean(this.context.map.getLayer(this.labelLayerId)),
      },
    }
  }

  override syncMapStyle(): void {
    this.tryAttachContours()
  }

  override dispose(): void {
    super.dispose()
    window.clearTimeout(this.fallbackTimer)
    window.clearTimeout(this.attachRetryTimer)
    this.worker?.terminate()
    this.worker = null

    for (const layerId of [this.labelLayerId, this.layerId, this.haloLayerId]) {
      if (this.context.map.getLayer(layerId)) {
        this.context.map.removeLayer(layerId)
      }
    }

    if (this.context.map.getSource(this.sourceId)) {
      this.context.map.removeSource(this.sourceId)
    }
  }

  private requestContours(grid: ScalarWeatherGrid): void {
    const worker = this.ensureWorker()
    const id = (this.requestId += 1)
    const request = createPressureContourRequest(id, grid, 4)
    this.contourStatus = 'pending'
    window.clearTimeout(this.fallbackTimer)

    try {
      worker.postMessage(request)
    } catch (error) {
      this.contourStatus = 'error'
      console.warn('[PressureLayer] Failed to request pressure contours.', error)
      this.setContours(createPressureContourGeoJson(request.data, request.meta, request.interval), 'fallback')
    }

    this.fallbackTimer = window.setTimeout(() => {
      if (this.requestId !== id) return
      if (this.contours?.features.length && this.areContourLayersPresent()) return
      this.setContours(createPressureContourGeoJson(request.data, request.meta, request.interval), 'fallback')
    }, 1200)
  }

  private ensureWorker(): Worker {
    if (this.worker) return this.worker

    this.worker = new Worker(new URL('../../workers/pressureContourWorker.ts', import.meta.url), {
      type: 'module',
    })

    this.worker.addEventListener('message', (event: MessageEvent<PressureContourResponse>) => {
      if (event.data.id !== this.requestId) return
      window.clearTimeout(this.fallbackTimer)
      this.setContours(event.data.geojson, 'worker')
    })

    this.worker.addEventListener('error', (event) => {
      event.preventDefault()
      this.contourStatus = 'error'
      console.warn('[PressureLayer] Pressure contours are unavailable.', event.message)
    })

    this.worker.addEventListener('messageerror', (event) => {
      this.contourStatus = 'error'
      console.warn('[PressureLayer] Pressure contour worker returned an unreadable message.', event)
    })

    return this.worker
  }

  private setContours(geojson: GeoJSON.FeatureCollection, status: 'worker' | 'fallback' = 'worker'): void {
    this.contours = geojson
    this.contourStatus = status
    this.tryAttachContours()
  }

  private tryAttachContours(): void {
    if (!this.contours) return
    if (!this.hasAttachableStyle()) return

    try {
      const source = this.context.map.getSource(this.sourceId) as GeoJSONSource | undefined

      if (source) {
        source.setData(this.contours)
      } else {
        this.context.map.addSource(this.sourceId, {
          type: 'geojson',
          data: this.contours,
        })
      }

      this.ensureContourLayers()
      this.updateLineVisibility()
      this.updateLineOpacity()
      this.attachStatus = this.areContourLayersPresent() ? 'attached' : 'retrying'
      this.attachError = ''
    } catch (error) {
      this.attachStatus = 'error'
      this.attachError = error instanceof Error ? error.message : String(error)
      console.warn('[PressureLayer] Failed to attach pressure contour layers.', error)
      this.scheduleAttachRetry()
      return
    }

    if (!this.areContourLayersPresent()) this.scheduleAttachRetry()
  }

  private scheduleAttachRetry(): void {
    this.attachStatus = this.attachStatus === 'error' ? 'error' : 'retrying'
    if (this.attachRetryTimer) return

    this.attachRetryTimer = window.setTimeout(() => {
      this.attachRetryTimer = 0
      this.tryAttachContours()
    }, 250)
  }

  private areContourLayersPresent(): boolean {
    return Boolean(
      this.context.map.getLayer(this.haloLayerId) &&
      this.context.map.getLayer(this.layerId) &&
      this.context.map.getLayer(this.labelLayerId),
    )
  }

  private hasAttachableStyle(): boolean {
    try {
      const style = this.context.map.getStyle()
      if (style?.version) return true
    } catch (error) {
      this.attachStatus = 'error'
      this.attachError = error instanceof Error ? error.message : String(error)
      this.scheduleAttachRetry()
      return false
    }

    this.attachStatus = 'retrying'
    this.scheduleAttachRetry()
    return false
  }

  private ensureContourLayers(): void {
    if (!this.context.map.getLayer(this.haloLayerId)) {
      this.context.map.addLayer({
        id: this.haloLayerId,
        type: 'line',
        source: this.sourceId,
        paint: {
          'line-color': 'rgba(255, 255, 255, 0.96)',
          'line-width': ['interpolate', ['linear'], ['zoom'], 2, 3.0, 6, 4.8, 9, 6.8],
          'line-blur': ['interpolate', ['linear'], ['zoom'], 2, 0.45, 7, 0.7],
          'line-opacity': this.visible && this.isolinesEnabled ? this.opacity * 0.92 : 0,
        },
        layout: {
          visibility: this.visible && this.isolinesEnabled ? 'visible' : 'none',
        },
      })
    }

    if (!this.context.map.getLayer(this.layerId)) {
      this.context.map.addLayer({
        id: this.layerId,
        type: 'line',
        source: this.sourceId,
        paint: {
          'line-color': 'rgba(17, 32, 45, 0.98)',
          'line-width': ['interpolate', ['linear'], ['zoom'], 2, 1.25, 6, 2.05, 9, 3.0],
          'line-opacity': this.visible && this.isolinesEnabled ? this.opacity : 0,
        },
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
          visibility: this.visible && this.isolinesEnabled ? 'visible' : 'none',
        },
      })
    }

    if (!this.context.map.getLayer(this.labelLayerId)) {
      this.context.map.addLayer({
        id: this.labelLayerId,
        type: 'symbol',
        source: this.sourceId,
        minzoom: 2.4,
        layout: {
          'symbol-placement': 'line',
          'symbol-spacing': ['interpolate', ['linear'], ['zoom'], 2, 420, 6, 300, 9, 220],
          'text-field': ['concat', ['to-string', ['get', 'value']], ' hPa'],
          'text-font': ['Noto Sans Regular'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 2, 10, 7, 12, 10, 14],
          'text-keep-upright': true,
          visibility: this.visible && this.isolinesEnabled ? 'visible' : 'none',
        },
        paint: {
          'text-color': 'rgba(13, 27, 40, 0.98)',
          'text-halo-color': 'rgba(255, 255, 255, 0.96)',
          'text-halo-width': 2.0,
          'text-halo-blur': 0.18,
          'text-opacity': this.visible && this.isolinesEnabled ? this.opacity : 0,
        },
      })
    }
  }

  private updateLineVisibility(): void {
    const visibility = this.visible && this.isolinesEnabled ? 'visible' : 'none'
    for (const layerId of [this.haloLayerId, this.layerId, this.labelLayerId]) {
      if (!this.context.map.getLayer(layerId)) continue
      this.context.map.setLayoutProperty(layerId, 'visibility', visibility)
    }
  }

  private updateLineOpacity(): void {
    const opacity = this.visible && this.isolinesEnabled ? this.opacity : 0
    if (this.context.map.getLayer(this.haloLayerId)) {
      this.context.map.setPaintProperty(this.haloLayerId, 'line-opacity', opacity * 0.92)
    }
    if (this.context.map.getLayer(this.layerId)) {
      this.context.map.setPaintProperty(this.layerId, 'line-opacity', opacity)
    }
    if (this.context.map.getLayer(this.labelLayerId)) {
      this.context.map.setPaintProperty(this.labelLayerId, 'text-opacity', opacity)
    }
  }
}
