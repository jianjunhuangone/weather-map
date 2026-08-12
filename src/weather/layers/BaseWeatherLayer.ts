import type { Map } from 'maplibre-gl'
import * as THREE from 'three'
import type { WeatherGridMeta, WeatherLayer, WeatherVariable } from '../../types/weather'

export interface WeatherRenderContext {
  map: Map
  scene: THREE.Scene
  camera: THREE.OrthographicCamera
  renderer: THREE.WebGLRenderer
  particleCanvas: HTMLCanvasElement
  width: number
  height: number
}

export interface WeatherLayerDebugState {
  id: WeatherVariable
  visible: boolean
  animated: boolean
}

export const MERCATOR_LATITUDE_LIMIT = 85.05112878

export function clampMercatorLatitude(latitude: number): number {
  return Math.min(MERCATOR_LATITUDE_LIMIT, Math.max(-MERCATOR_LATITUDE_LIMIT, latitude))
}

export function worldCopyLongitudeOffsets(west: number, east: number, centerLng: number, copyCount = 3): number[] {
  const copies = Math.max(1, Math.floor(copyCount))
  const half = Math.floor(copies / 2)
  const dataCenter = west + (east - west) / 2
  const baseOffset = Math.round((centerLng - dataCenter) / 360) * 360

  return Array.from({ length: copies }, (_, index) => baseOffset + (index - half) * 360)
}

export function wrapLongitudeForWeatherGrid(longitude: number, west: number, east: number): number {
  const dataCenter = west + (east - west) / 2
  return longitude - Math.round((longitude - dataCenter) / 360) * 360
}

export abstract class BaseWeatherLayer implements WeatherLayer {
  visible = false
  readonly id: WeatherVariable
  protected opacity = 1
  protected time = new Date()
  protected readonly context: WeatherRenderContext

  protected constructor(id: WeatherVariable, context: WeatherRenderContext) {
    this.id = id
    this.context = context
  }

  abstract loadData(data: Parameters<WeatherLayer['loadData']>[0]): Promise<void> | void

  setTime(time: Date): void {
    this.time = time
  }

  setOpacity(value: number): void {
    this.opacity = Math.min(1, Math.max(0, value))
  }

  setVisible(visible: boolean): void {
    this.visible = visible
  }

  setParticlesEnabled(_enabled: boolean): void {}

  setIsolinesEnabled(_enabled: boolean): void {}

  setMapMoving(_moving: boolean): void {}

  isAnimated(): boolean {
    return false
  }

  animationFrameIntervalMs(): number {
    return 0
  }

  dirtyRenderBypassesAnimationInterval(): boolean {
    return true
  }

  render(): void {}

  resize(): void {}

  syncMapView(): void {}

  syncMapStyle(): void {}

  debugState(): WeatherLayerDebugState {
    return {
      id: this.id,
      visible: this.visible,
      animated: this.isAnimated(),
    }
  }

  dispose(): void {}

  protected projectedPlane(meta: WeatherGridMeta, longitudeOffset = 0): { x: number; y: number; width: number; height: number } {
    const northWest = this.context.map.project([meta.west + longitudeOffset, clampMercatorLatitude(meta.north)])
    const southEast = this.context.map.project([meta.east + longitudeOffset, clampMercatorLatitude(meta.south)])
    const width = Math.max(1, Math.abs(southEast.x - northWest.x))
    const height = Math.max(1, Math.abs(southEast.y - northWest.y))

    return {
      x: (northWest.x + southEast.x) / 2,
      y: (northWest.y + southEast.y) / 2,
      width,
      height,
    }
  }
}
