import * as THREE from 'three'
import type { PerformanceLevel, WeatherGrid, WeatherGridMeta, WindGrid } from '../../types/weather'
import { weatherFieldFragmentShader, weatherFieldVertexShader } from '../../shaders/weatherField'
import { cssDistanceToCanvasPixels, getCanvasScale } from '../core/canvasCoordinates'
import { WEATHER_RAMPS } from '../core/colorRamps'
import { createWindSpeedDataTexture } from '../core/gridTexture'
import {
  WIND_ANIMATION_FRAME_INTERVAL_MS,
  type WindParticleBudget,
  windParticleBand,
  windParticleBudget,
  windParticleSpeedScale,
} from '../core/renderBudget'
import { isWindGrid } from '../core/validation'
import {
  BaseWeatherLayer,
  clampMercatorLatitude,
  type WeatherRenderContext,
  worldCopyLongitudeOffsets,
  wrapLongitudeForWeatherGrid,
} from './BaseWeatherLayer'

interface WindParticle {
  x: number
  y: number
  age: number
  variance: number
  seed: number
}

interface WindSample {
  u: number
  v: number
  speed: number
}

interface WindViewportTransform {
  canvasToCssX: number
  canvasToCssY: number
  leftLng: number
  lonPerCssPx: number
  topMercatorY: number
  mercatorYPerCssPx: number
}

export class WindLayer extends BaseWeatherLayer {
  private readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  private readonly meshes: Array<THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>>
  private readonly particles: WindParticle[] = []
  private readonly particleContext: CanvasRenderingContext2D | null
  private texture: THREE.DataTexture | null = null
  private grid: WindGrid | null = null
  private meta: WeatherGridMeta | null = null
  private particlesEnabled = true
  private resetCursor = 0
  private viewportTransform: WindViewportTransform | null = null
  private particleBudget: WindParticleBudget | null = null
  private performanceLevel: PerformanceLevel = 'auto'
  private readonly segmentBuckets: [number[], number[], number[]] = [[], [], []]
  private movingUntil = 0

  constructor(context: WeatherRenderContext) {
    super('wind', context)
    const geometry = new THREE.PlaneGeometry(1, 1)
    const material = this.createMaterial()
    this.meshes = Array.from({ length: 3 }, () => new THREE.Mesh(geometry, material))
    this.mesh = this.meshes[1]

    for (const mesh of this.meshes) {
      mesh.frustumCulled = false
      mesh.renderOrder = 1
      mesh.visible = false
      this.context.scene.add(mesh)
    }

    this.particleContext = this.context.particleCanvas.getContext('2d')
  }

  loadData(data: WeatherGrid): void {
    if (!isWindGrid(data)) return

    this.texture?.dispose()
    this.texture = createWindSpeedDataTexture(data)
    this.grid = data
    this.meta = data.meta

    this.mesh.material.uniforms.uGrid.value = this.texture
    this.mesh.material.uniforms.uNoData.value = data.meta.noData
    this.mesh.material.uniforms.uLayerAlpha.value = WEATHER_RAMPS.wind.fieldAlpha
    this.setMeshVisibility(this.visible)
    this.resetParticles()
    this.render()
  }

  setOpacity(value: number): void {
    super.setOpacity(value)
    this.mesh.material.uniforms.uOpacity.value = this.opacity
  }

  setVisible(visible: boolean): void {
    super.setVisible(visible)
    this.setMeshVisibility(visible && Boolean(this.meta))
    if (!visible) this.clearParticles()
  }

  setParticlesEnabled(enabled: boolean): void {
    this.particlesEnabled = enabled
    if (!enabled) this.clearParticles()
  }

  setMapMoving(moving: boolean): void {
    this.movingUntil = moving ? Number.POSITIVE_INFINITY : 0
    this.viewportTransform = null
    if (moving) this.clearParticles()
  }

  setPerformanceLevel(level: PerformanceLevel): void {
    if (this.performanceLevel === level) return
    this.performanceLevel = level
    this.particleBudget = null
    this.viewportTransform = null
    if (!this.grid) return
    this.resetParticles()
  }

  isAnimated(): boolean {
    return this.visible && this.particlesEnabled && Boolean(this.grid)
  }

  animationFrameIntervalMs(): number {
    if (this.isMapMoving()) return this.particleBudget?.movingFrameIntervalMs ?? 48
    return this.particleBudget?.frameIntervalMs ?? WIND_ANIMATION_FRAME_INTERVAL_MS
  }

  dirtyRenderBypassesAnimationInterval(): boolean {
    return false
  }

  render(): void {
    if (!this.visible || !this.meta) return

    this.mesh.material.uniforms.uTime.value = now() / 1000
    const offsets = worldCopyLongitudeOffsets(this.meta.west, this.meta.east, this.context.map.getCenter().lng, this.meshes.length)

    for (let index = 0; index < this.meshes.length; index += 1) {
      const mesh = this.meshes[index]
      const offset = offsets[index] ?? 0
      const plane = this.projectedPlane(this.meta, offset)
      mesh.visible = true
      mesh.position.set(plane.x, plane.y, 0)
      mesh.scale.set(plane.width, plane.height, 1)
    }

    this.viewportTransform = this.createViewportTransform()
    this.drawParticles()
  }

  resize(): void {
    this.clearParticles()
    this.particles.length = 0
    this.particleBudget = null
    this.viewportTransform = null
  }

  syncMapView(): void {
    const wasMoving = this.isMapMoving()
    this.movingUntil = now() + 220
    this.viewportTransform = null
    if (!wasMoving) this.clearParticles()
  }

  dispose(): void {
    this.clearParticles()
    for (const mesh of this.meshes) {
      this.context.scene.remove(mesh)
    }
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
    this.texture?.dispose()
  }

  override debugState(): ReturnType<BaseWeatherLayer['debugState']> & {
    performanceLevel: PerformanceLevel
    meshCount: number
    visibleMeshes: number
    particleCount: number
    particleBudget: WindParticleBudget | null
    planes: Array<{ visible: boolean; x: number; y: number; width: number; height: number }>
  } {
    return {
      ...super.debugState(),
      meshCount: this.meshes.length,
      visibleMeshes: this.meshes.filter((mesh) => mesh.visible).length,
      particleCount: this.particles.length,
      performanceLevel: this.performanceLevel,
      particleBudget: this.particleBudget,
      planes: this.meshes.map((mesh) => ({
        visible: mesh.visible,
        x: mesh.position.x,
        y: mesh.position.y,
        width: mesh.scale.x,
        height: mesh.scale.y,
      })),
    }
  }

  private createMaterial(): THREE.ShaderMaterial {
    const ramp = WEATHER_RAMPS.wind

    return new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: weatherFieldVertexShader,
      fragmentShader: weatherFieldFragmentShader,
      uniforms: {
        uGrid: { value: null },
        uOpacity: { value: this.opacity },
        uRampId: { value: ramp.id },
        uRangeMin: { value: ramp.min },
        uRangeMax: { value: ramp.max },
        uVisualMin: { value: ramp.min },
        uVisualMax: { value: ramp.max },
        uLocalContrast: { value: ramp.localContrast },
        uColorCurve: { value: ramp.colorCurve },
        uNoData: { value: -9999 },
        uLayerAlpha: { value: ramp.fieldAlpha },
        uTime: { value: 0 },
      },
    })
  }

  private drawParticles(): void {
    if (!this.particlesEnabled || !this.particleContext || !this.grid) return

    const startTime = now()
    const ctx = this.particleContext
    const canvas = this.context.particleCanvas
    if (this.particles.length === 0) this.resetParticles()
    if (!this.viewportTransform) this.viewportTransform = this.createViewportTransform()
    if (!this.viewportTransform) return
    const moving = this.isMapMoving()
    const particleLimit = this.activeParticleLimit(moving)
    if (particleLimit <= 0) return

    ctx.globalCompositeOperation = 'destination-in'
    ctx.fillStyle = `rgba(0, 0, 0, ${this.particleBudget?.trailRetention ?? 0.88})`
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.globalCompositeOperation = 'source-over'
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    const segments = this.segmentBuckets
    segments[0].length = 0
    segments[1].length = 0
    segments[2].length = 0
    const stepScale = cssDistanceToCanvasPixels(canvas, 1.04)

    for (let particleIndex = 0; particleIndex < particleLimit; particleIndex += 1) {
      const particle = this.particles[particleIndex]
      const sampled = this.sampleWindAtPixel(particle.x, particle.y)
      const previousX = particle.x
      const previousY = particle.y

      if (!sampled || particle.age <= 0) {
        this.resetParticle(particle)
        continue
      }

      const speedScale = windParticleSpeedScale(sampled.speed) * (0.92 + particle.variance * 0.18)
      particle.x += sampled.u * stepScale * speedScale
      particle.y -= sampled.v * stepScale * speedScale
      particle.age -= 1

      if (
        particle.x < 0 ||
        particle.x > canvas.width ||
        particle.y < 0 ||
        particle.y > canvas.height
      ) {
        this.resetParticle(particle)
        continue
      }

      segments[moving ? 1 : windParticleBand(sampled.speed)].push(previousX, previousY, particle.x, particle.y)
    }

    this.strokeParticleSegments(ctx, canvas, segments)
    this.adaptParticleBudget(now() - startTime)
  }

  private resetParticles(): void {
    const canvas = this.context.particleCanvas
    const rect = canvas.getBoundingClientRect()
    const cssWidth = Math.max(1, rect.width || this.context.width)
    const cssHeight = Math.max(1, rect.height || this.context.height)
    const pixelRatio = Math.max(1, canvas.width / cssWidth)
    const budget = windParticleBudget(cssWidth, cssHeight, pixelRatio, this.performanceLevel)
    const targetCount = budget.particleCount
    this.particleBudget = budget
    this.particles.length = 0

    for (let index = 0; index < targetCount; index += 1) {
      const particle = { x: 0, y: 0, age: 0, variance: 0, seed: deterministicParticleSeed(index, targetCount, this.meta) }
      this.resetParticle(particle)
      this.particles.push(particle)
    }
  }

  private resetParticle(particle: WindParticle): void {
    const canvas = this.context.particleCanvas
    const base = particle.seed + this.resetCursor * 0.377 + (this.meta ? this.meta.nx * 0.0013 + this.meta.ny * 0.0021 : 0)
    const xSeed = hash01(base + 0.17)
    const ySeed = hash01(base + 1.91)
    const ageSeed = hash01(base + 3.43)
    particle.seed = hash01(base + 5.77)
    particle.x = xSeed * canvas.width
    particle.y = ySeed * canvas.height
    particle.age = 70 + Math.floor(ageSeed * 128)
    particle.variance = hash01(base + 8.31)
    this.resetCursor += 1
  }

  private clearParticles(): void {
    this.particleContext?.clearRect(0, 0, this.context.particleCanvas.width, this.context.particleCanvas.height)
  }

  private sampleWindAtPixel(x: number, y: number): WindSample | null {
    if (!this.grid || !this.viewportTransform) return null

    const transform = this.viewportTransform
    const cssX = x * transform.canvasToCssX
    const cssY = y * transform.canvasToCssY
    const { meta } = this.grid
    const longitude = wrapLongitudeForWeatherGrid(transform.leftLng + cssX * transform.lonPerCssPx, meta.west, meta.east)
    const latitude = mercatorYToLatitude(transform.topMercatorY + cssY * transform.mercatorYPerCssPx)

    if (longitude < meta.west || longitude > meta.east || latitude < meta.south || latitude > meta.north) {
      return null
    }

    const gx = ((longitude - meta.west) / (meta.east - meta.west)) * (meta.nx - 1)
    const gy = ((meta.north - latitude) / (meta.north - meta.south)) * (meta.ny - 1)
    return this.bilinearWind(gx, gy)
  }

  private bilinearWind(x: number, y: number): WindSample | null {
    if (!this.grid) return null

    const x0 = Math.max(0, Math.min(this.grid.meta.nx - 1, Math.floor(x)))
    const y0 = Math.max(0, Math.min(this.grid.meta.ny - 1, Math.floor(y)))
    const x1 = Math.max(0, Math.min(this.grid.meta.nx - 1, x0 + 1))
    const y1 = Math.max(0, Math.min(this.grid.meta.ny - 1, y0 + 1))
    const tx = x - x0
    const ty = y - y0

    const index00 = y0 * this.grid.meta.nx + x0
    const index10 = y0 * this.grid.meta.nx + x1
    const index01 = y1 * this.grid.meta.nx + x0
    const index11 = y1 * this.grid.meta.nx + x1
    const noData = this.grid.meta.noData
    const values = [index00, index10, index01, index11]

    if (values.some((index) => this.grid?.u[index] === noData || this.grid?.v[index] === noData)) {
      return null
    }

    const u0 = lerp(this.grid.u[index00] ?? 0, this.grid.u[index10] ?? 0, tx)
    const u1 = lerp(this.grid.u[index01] ?? 0, this.grid.u[index11] ?? 0, tx)
    const v0 = lerp(this.grid.v[index00] ?? 0, this.grid.v[index10] ?? 0, tx)
    const v1 = lerp(this.grid.v[index01] ?? 0, this.grid.v[index11] ?? 0, tx)

    const u = lerp(u0, u1, ty)
    const v = lerp(v0, v1, ty)

    return {
      u,
      v,
      speed: Math.hypot(u, v),
    }
  }

  private strokeParticleSegments(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, segments: number[][]): void {
    const styles = [
      { width: 1.35, color: `rgba(18, 22, 26, ${0.32 + this.opacity * 0.30})` },
      { width: 1.75, color: `rgba(8, 10, 12, ${0.40 + this.opacity * 0.34})` },
      { width: 2.35, color: `rgba(0, 0, 0, ${0.48 + this.opacity * 0.34})` },
    ]

    for (let band = 0; band < segments.length; band += 1) {
      const segment = segments[band]
      if (!segment.length) continue

      ctx.beginPath()
      ctx.lineWidth = Math.max(1, cssDistanceToCanvasPixels(canvas, styles[band].width))
      ctx.strokeStyle = styles[band].color

      for (let index = 0; index < segment.length; index += 4) {
        ctx.moveTo(segment[index], segment[index + 1])
        ctx.lineTo(segment[index + 2], segment[index + 3])
      }

      ctx.stroke()
    }
  }

  private setMeshVisibility(visible: boolean): void {
    for (const mesh of this.meshes) {
      mesh.visible = visible
    }
  }

  private createViewportTransform(): WindViewportTransform | null {
    const width = Math.max(1, this.context.width)
    const height = Math.max(1, this.context.height)
    const topLeft = this.context.map.unproject([0, 0])
    const bottomRight = this.context.map.unproject([width, height])
    const scale = getCanvasScale(this.context.particleCanvas)
    const topMercatorY = latitudeToMercatorY(topLeft.lat)

    return {
      canvasToCssX: 1 / Math.max(0.0001, scale.x),
      canvasToCssY: 1 / Math.max(0.0001, scale.y),
      leftLng: topLeft.lng,
      lonPerCssPx: (bottomRight.lng - topLeft.lng) / width,
      topMercatorY,
      mercatorYPerCssPx: (latitudeToMercatorY(bottomRight.lat) - topMercatorY) / height,
    }
  }

  private adaptParticleBudget(drawCostMs: number): void {
    const budget = this.particleBudget
    if (!budget || drawCostMs <= 22 || this.particles.length <= budget.minParticleCount) return

    const nextCount = Math.max(budget.minParticleCount, Math.floor(this.particles.length * 0.86))
    if (nextCount >= this.particles.length) return

    this.particles.length = nextCount
    this.particleBudget = {
      ...budget,
      particleCount: nextCount,
      trailRetention: Math.min(0.93, budget.trailRetention + 0.015),
    }
  }

  private activeParticleLimit(moving: boolean): number {
    const budget = this.particleBudget
    if (!budget) return this.particles.length
    return Math.min(this.particles.length, moving ? budget.movingParticleCount : budget.particleCount)
  }

  private isMapMoving(): boolean {
    return now() < this.movingUntil
  }
}

function lerp(start: number, end: number, amount: number): number {
  return start + (end - start) * amount
}

function now(): number {
  return typeof performance === 'undefined' ? Date.now() : performance.now()
}

function latitudeToMercatorY(latitude: number): number {
  const radians = clampMercatorLatitude(latitude) * (Math.PI / 180)
  return Math.log(Math.tan(Math.PI / 4 + radians / 2))
}

function mercatorYToLatitude(y: number): number {
  return (Math.atan(Math.sinh(y)) * 180) / Math.PI
}

function deterministicParticleSeed(index: number, total: number, meta: WeatherGridMeta | null): number {
  const gridSalt = meta ? meta.nx * 0.017 + meta.ny * 0.031 + meta.west * 0.001 + meta.north * 0.001 : 0
  return hash01((index + 1) * 0.61803398875 + total * 0.00037 + gridSalt)
}

function hash01(value: number): number {
  const mixed = Math.sin(value * 12.9898 + 78.233) * 43758.5453
  return mixed - Math.floor(mixed)
}
