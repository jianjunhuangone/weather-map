import type { Map } from 'maplibre-gl'
import * as THREE from 'three'
import type { GridWeatherVariable, PerformanceLevel, WeatherGrid } from '../types/weather'
import type { WeatherCanvasSize } from './core/canvasSizing'
import { shouldRenderAnimationFrame, weatherRenderPixelRatio } from './core/renderBudget'
import { CloudLayer } from './layers/SpecializedScalarLayers'
import { PressureLayer } from './layers/PressureLayer'
import { ScalarFieldLayer } from './layers/ScalarFieldLayer'
import { WindLayer } from './layers/WindLayer'
import type { BaseWeatherLayer, WeatherRenderContext } from './layers/BaseWeatherLayer'

export class WeatherOverlayController {
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.OrthographicCamera(0, 1, 0, 1, 0.1, 10)
  private readonly renderer: THREE.WebGLRenderer
  private readonly context: WeatherRenderContext
  private readonly layers: Record<GridWeatherVariable, BaseWeatherLayer>
  private activeLayer: GridWeatherVariable = 'wind'
  private continuousFrame = 0
  private scheduledFrame = 0
  private renderDirty = true
  private lastWidth = 0
  private lastHeight = 0
  private lastPixelRatio = 0
  private lastAnimatedRenderTime = 0
  private performanceLevel: PerformanceLevel = 'auto'
  private mapMoving = false
  private disposed = false

  constructor(
    map: Map,
    weatherCanvas: HTMLCanvasElement,
    particleCanvas: HTMLCanvasElement,
  ) {
    this.camera.position.set(0, 0, 1)

    this.renderer = new THREE.WebGLRenderer({
      canvas: weatherCanvas,
      alpha: true,
      antialias: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    })
    this.renderer.autoClear = true
    this.renderer.setClearColor(0x000000, 0)

    this.context = {
      map,
      scene: this.scene,
      camera: this.camera,
      renderer: this.renderer,
      particleCanvas,
      width: 1,
      height: 1,
    }

    this.layers = {
      wind: new WindLayer(this.context),
      temperature: new ScalarFieldLayer('temperature', this.context),
      rain: new ScalarFieldLayer('rain', this.context),
      clouds: new CloudLayer(this.context),
      pressure: new PressureLayer(this.context),
      waves: new ScalarFieldLayer('waves', this.context),
    }

    this.setActiveLayer(this.activeLayer)
    this.resize()
    this.requestRender()
  }

  loadGrid(grid: WeatherGrid): void {
    this.layers[grid.meta.variable].loadData(grid)
    this.layers[grid.meta.variable].setTime(new Date(grid.meta.forecastTime))
    this.updateAnimationLoop()
    this.requestRender()
  }

  setActiveLayer(layer: GridWeatherVariable): void {
    this.activeLayer = layer

    for (const weatherLayer of Object.values(this.layers)) {
      weatherLayer.setVisible(weatherLayer.id === layer)
    }

    this.updateAnimationLoop()
    this.requestRender()
  }

  setOpacity(value: number): void {
    this.layers[this.activeLayer].setOpacity(value)
    this.requestRender()
  }

  setParticlesEnabled(enabled: boolean): void {
    this.layers.wind.setParticlesEnabled(enabled)
    this.updateAnimationLoop()
    this.requestRender()
  }

  setIsolinesEnabled(enabled: boolean): void {
    this.layers.pressure.setIsolinesEnabled(enabled)
    this.requestRender()
  }

  setPerformanceLevel(level: PerformanceLevel): void {
    if (this.performanceLevel === level) return
    this.performanceLevel = level

    for (const layer of Object.values(this.layers)) {
      setLayerPerformanceLevel(layer, level)
      layer.resize()
    }

    this.lastPixelRatio = 0
    this.resize()
    this.updateAnimationLoop()
    this.requestRender()
  }

  setMapMoving(moving: boolean): void {
    if (this.disposed || this.mapMoving === moving) return
    this.mapMoving = moving

    for (const layer of Object.values(this.layers)) {
      layer.setMapMoving(moving)
    }

    if (moving && this.continuousFrame) {
      window.cancelAnimationFrame(this.continuousFrame)
      this.continuousFrame = 0
    }

    if (!moving) {
      this.syncMapView()
      this.updateAnimationLoop()
    }
  }

  syncMapView(): void {
    if (this.disposed) return

    for (const layer of Object.values(this.layers)) {
      layer.syncMapView()
    }

    this.requestRender()
  }

  syncMapStyle(): void {
    if (this.disposed) return

    for (const layer of Object.values(this.layers)) {
      layer.syncMapStyle()
    }

    this.requestRender()
  }

  resize(size?: WeatherCanvasSize): void {
    const canvas = this.renderer.domElement
    const rect = size ? null : canvas.getBoundingClientRect()
    const width = size?.width ?? Math.max(1, Math.floor(rect?.width ?? 1))
    const height = size?.height ?? Math.max(1, Math.floor(rect?.height ?? 1))
    const pixelRatio = size?.pixelRatio ?? weatherRenderPixelRatio(window.devicePixelRatio || 1, width, height, this.performanceLevel)

    if (width === this.lastWidth && height === this.lastHeight && pixelRatio === this.lastPixelRatio) {
      return
    }

    this.lastWidth = width
    this.lastHeight = height
    this.lastPixelRatio = pixelRatio

    this.context.width = width
    this.context.height = height
    this.renderer.setPixelRatio(pixelRatio)
    this.renderer.setSize(width, height, false)
    this.context.particleCanvas.width = size?.backingWidth ?? Math.floor(width * pixelRatio)
    this.context.particleCanvas.height = size?.backingHeight ?? Math.floor(height * pixelRatio)
    this.camera.left = 0
    this.camera.right = width
    this.camera.top = 0
    this.camera.bottom = height
    this.camera.updateProjectionMatrix()

    for (const layer of Object.values(this.layers)) {
      layer.resize()
    }

    this.requestRender()
  }

  render(): void {
    if (this.disposed) return
    if (this.mapMoving) return
    this.layers[this.activeLayer].render()
    this.renderer.clear()
    this.renderer.render(this.scene, this.camera)
  }

  debugState(): Record<string, unknown> {
    const size = this.renderer.getSize(new THREE.Vector2())
    const drawingBufferSize = this.renderer.getDrawingBufferSize(new THREE.Vector2())

    return {
      activeLayer: this.activeLayer,
      performanceLevel: this.performanceLevel,
      mapMoving: this.mapMoving,
      sceneChildren: this.scene.children.length,
      renderer: {
        width: size.x,
        height: size.y,
        drawingBufferWidth: drawingBufferSize.x,
        drawingBufferHeight: drawingBufferSize.y,
      },
      camera: {
        left: this.camera.left,
        right: this.camera.right,
        top: this.camera.top,
        bottom: this.camera.bottom,
        near: this.camera.near,
        far: this.camera.far,
        z: this.camera.position.z,
      },
      layer: this.layers[this.activeLayer].debugState(),
    }
  }

  dispose(): void {
    this.disposed = true
    window.cancelAnimationFrame(this.continuousFrame)
    window.cancelAnimationFrame(this.scheduledFrame)

    for (const layer of Object.values(this.layers)) {
      layer.dispose()
    }

    this.renderer.dispose()
  }

  private requestRender(): void {
    if (this.disposed) return
    this.renderDirty = true
    if (this.continuousFrame || this.scheduledFrame) return

    this.scheduledFrame = window.requestAnimationFrame(() => {
      this.scheduledFrame = 0
      if (!this.renderDirty) return
      this.renderDirty = false
      this.render()
    })
  }

  private updateAnimationLoop(): void {
    if (this.disposed) return
    const shouldAnimate = this.layers[this.activeLayer].isAnimated()

    if (shouldAnimate && !this.continuousFrame) {
      this.lastAnimatedRenderTime = 0
      this.startContinuousRender()
    }

    if (!shouldAnimate && this.continuousFrame) {
      window.cancelAnimationFrame(this.continuousFrame)
      this.continuousFrame = 0
    }
  }

  private startContinuousRender(): void {
    const tick = (): void => {
      if (this.disposed) return
      if (!this.layers[this.activeLayer].isAnimated()) {
        this.continuousFrame = 0
        return
      }

      const frameTime = now()
      const layer = this.layers[this.activeLayer]
      const minInterval = layer.animationFrameIntervalMs()
      const dirtyBypass = layer.dirtyRenderBypassesAnimationInterval() && this.renderDirty

      if (shouldRenderAnimationFrame(frameTime, this.lastAnimatedRenderTime, minInterval, dirtyBypass)) {
        this.renderDirty = false
        this.lastAnimatedRenderTime = frameTime
        this.render()
      }

      this.continuousFrame = window.requestAnimationFrame(tick)
    }

    this.continuousFrame = window.requestAnimationFrame(tick)
  }
}

function now(): number {
  return typeof performance === 'undefined' ? Date.now() : performance.now()
}

function setLayerPerformanceLevel(layer: BaseWeatherLayer, level: PerformanceLevel): void {
  const layerWithBudget = layer as BaseWeatherLayer & { setPerformanceLevel?: (level: PerformanceLevel) => void }
  layerWithBudget.setPerformanceLevel?.(level)
}
