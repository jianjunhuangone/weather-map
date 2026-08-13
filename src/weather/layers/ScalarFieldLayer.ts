import * as THREE from 'three'
import type {
  ExtendedGridWeatherVariable,
  PerformanceLevel,
  ScalarWeatherGrid,
  WeatherGrid,
  WeatherGridMeta,
  WeatherVariable,
} from '../../types/weather'
import { weatherFieldFragmentShader, weatherFieldVertexShader } from '../../shaders/weatherField'
import { cssDistanceToCanvasPixels, getCanvasScale } from '../core/canvasCoordinates'
import { WEATHER_RAMPS } from '../core/colorRamps'
import { createScalarDataTexture } from '../core/gridTexture'
import { scalarAnimationFrameIntervalMs, scalarParticleTargetCount } from '../core/renderBudget'
import { scalarVisualRange } from '../core/scalarVisualRange'
import { createScalarParticles, type ExtendedScalarWeatherGrid, type ScalarParticle } from '../core/scalarParticles'
import { isWindGrid } from '../core/validation'
import { BaseWeatherLayer, clampMercatorLatitude, type WeatherRenderContext, worldCopyLongitudeOffsets } from './BaseWeatherLayer'

interface ProjectedScalarParticle {
  particle: ScalarParticle
  points: Array<{ x: number; y: number }>
}

export class ScalarFieldLayer extends BaseWeatherLayer {
  protected mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
  private readonly meshes: Array<THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>>
  private readonly particleContext: CanvasRenderingContext2D | null
  private particles: ScalarParticle[] = []
  private projectedParticles: ProjectedScalarParticle[] | null = null
  protected texture: THREE.DataTexture | null = null
  protected meta: WeatherGridMeta | null = null
  private grid: ExtendedScalarWeatherGrid | null = null
  private performanceLevel: PerformanceLevel = 'auto'
  private readonly scalarVariable: ExtendedGridWeatherVariable

  constructor(id: ExtendedGridWeatherVariable, context: WeatherRenderContext) {
    super(id as WeatherVariable, context)
    this.scalarVariable = id
    const material = this.createMaterial()
    this.meshes = Array.from({ length: 3 }, () => new THREE.Mesh(new THREE.BufferGeometry(), material))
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
    if (isWindGrid(data)) return
    this.setScalarGrid(data)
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

  isAnimated(): boolean {
    return this.visible && Boolean(this.meta) && this.particles.length > 0
  }

  animationFrameIntervalMs(): number {
    return scalarAnimationFrameIntervalMs(this.performanceLevel)
  }

  setPerformanceLevel(level: PerformanceLevel): void {
    if (this.performanceLevel === level) return
    this.performanceLevel = level
    if (!this.grid) return
    this.particles = createScalarParticles(this.grid, this.scalarParticleBudget())
    this.projectedParticles = null
    this.clearParticles()
  }

  render(): void {
    if (!this.visible || !this.meta) return

    this.mesh.material.uniforms.uTime.value = now() / 1000
    const offsets = worldCopyLongitudeOffsets(this.meta.west, this.meta.east, this.context.map.getCenter().lng, this.meshes.length)

    for (let index = 0; index < this.meshes.length; index += 1) {
      const mesh = this.meshes[index]
      const offset = offsets[index] ?? 0
      mesh.visible = true
      mesh.geometry.dispose()
      mesh.geometry = this.createProjectedHeatmapGeometry(this.meta, offset)
    }

    this.drawScalarParticles()
  }

  dispose(): void {
    this.clearParticles()
    for (const mesh of this.meshes) {
      this.context.scene.remove(mesh)
    }
    for (const mesh of this.meshes) {
      mesh.geometry.dispose()
    }
    this.mesh.material.dispose()
    this.texture?.dispose()
  }

  protected setScalarGrid(grid: ExtendedScalarWeatherGrid): void {
    this.texture?.dispose()
    this.texture = createScalarDataTexture(grid as ScalarWeatherGrid)
    this.grid = grid
    this.meta = grid.meta
    this.particles = createScalarParticles(grid, this.scalarParticleBudget())
    this.projectedParticles = null
    this.clearParticles()

    const ramp = WEATHER_RAMPS[this.scalarVariable]
    const visualRange = scalarVisualRange(grid as ScalarWeatherGrid)
    this.mesh.material.uniforms.uGrid.value = this.texture
    this.mesh.material.uniforms.uRampId.value = ramp.id
    this.mesh.material.uniforms.uRangeMin.value = ramp.min
    this.mesh.material.uniforms.uRangeMax.value = ramp.max
    this.mesh.material.uniforms.uVisualMin.value = visualRange.min
    this.mesh.material.uniforms.uVisualMax.value = visualRange.max
    this.mesh.material.uniforms.uLocalContrast.value = visualRange.localContrast
    this.mesh.material.uniforms.uColorCurve.value = visualRange.colorCurve
    this.mesh.material.uniforms.uNoData.value = grid.meta.noData
    this.mesh.material.uniforms.uLayerAlpha.value = ramp.fieldAlpha
    this.setMeshVisibility(this.visible)
    this.render()
  }

  resize(): void {
    this.projectedParticles = null
    this.clearParticles()
  }

  syncMapView(): void {
    this.projectedParticles = null
    this.clearParticles()
  }

  override debugState(): ReturnType<BaseWeatherLayer['debugState']> & {
    performanceLevel: PerformanceLevel
    meshCount: number
    visibleMeshes: number
    texture: { width: number; height: number; format: number; type: number } | null
    uniforms: {
      opacity: number
      rampId: number
      rangeMin: number
      rangeMax: number
      visualMin: number
      visualMax: number
      localContrast: number
      colorCurve: number
      layerAlpha: number
    }
    planes: Array<{ visible: boolean; x: number; y: number; width: number; height: number }>
  } {
    return {
      ...super.debugState(),
      performanceLevel: this.performanceLevel,
      meshCount: this.meshes.length,
      visibleMeshes: this.meshes.filter((mesh) => mesh.visible).length,
      texture: this.texture
        ? {
            width: this.texture.image.width,
            height: this.texture.image.height,
            format: this.texture.format,
            type: this.texture.type,
          }
        : null,
      uniforms: {
        opacity: this.mesh.material.uniforms.uOpacity.value as number,
        rampId: this.mesh.material.uniforms.uRampId.value as number,
        rangeMin: this.mesh.material.uniforms.uRangeMin.value as number,
        rangeMax: this.mesh.material.uniforms.uRangeMax.value as number,
        visualMin: this.mesh.material.uniforms.uVisualMin.value as number,
        visualMax: this.mesh.material.uniforms.uVisualMax.value as number,
        localContrast: this.mesh.material.uniforms.uLocalContrast.value as number,
        colorCurve: this.mesh.material.uniforms.uColorCurve.value as number,
        layerAlpha: this.mesh.material.uniforms.uLayerAlpha.value as number,
      },
      planes: this.meshes.map((mesh) => ({
        visible: mesh.visible,
        ...meshGeometryBounds(mesh.geometry),
      })),
    }
  }

  protected createMaterial(): THREE.ShaderMaterial {
    const ramp = WEATHER_RAMPS[this.scalarVariable]

    return new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: weatherFieldVertexShader,
      fragmentShader: this.scalarVariable === 'waves' ? waveFieldFragmentShader() : weatherFieldFragmentShader,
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

  private setMeshVisibility(visible: boolean): void {
    for (const mesh of this.meshes) {
      mesh.visible = visible
    }
  }

  private scalarParticleBudget(): number {
    const canvas = this.context.particleCanvas
    const rect = canvas.getBoundingClientRect()
    const cssWidth = Math.max(1, rect.width || this.context.width)
    const cssHeight = Math.max(1, rect.height || this.context.height)
    const pixelRatio = Math.max(1, canvas.width / cssWidth)
    return scalarParticleTargetCount(cssWidth, cssHeight, pixelRatio, this.performanceLevel)
  }

  private drawScalarParticles(): void {
    if (!this.particleContext || !this.meta || !this.particles.length) return

    const ctx = this.particleContext
    const canvas = this.context.particleCanvas
    const projectedParticles = this.getProjectedParticles()
    const time = now() / 1000

    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.globalCompositeOperation = 'source-over'
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    for (const projectedParticle of projectedParticles) {
      for (const point of projectedParticle.points) {
        this.drawScalarParticle(ctx, canvas, projectedParticle.particle, point.x, point.y, time)
      }
    }
  }

  private getProjectedParticles(): ProjectedScalarParticle[] {
    if (this.projectedParticles) return this.projectedParticles
    if (!this.meta) return []

    const canvas = this.context.particleCanvas
    const scale = getCanvasScale(canvas)
    const offsets = worldCopyLongitudeOffsets(this.meta.west, this.meta.east, this.context.map.getCenter().lng, 3)
    const padding = cssDistanceToCanvasPixels(canvas, 28)

    this.projectedParticles = this.particles
      .map((particle) => {
        const points = offsets
          .map((offset) => {
            const projected = this.context.map.project([particle.lon + offset, clampMercatorLatitude(particle.lat)])
            return { x: projected.x * scale.x, y: projected.y * scale.y }
          })
          .filter((point) => (
            point.x >= -padding &&
            point.x <= canvas.width + padding &&
            point.y >= -padding &&
            point.y <= canvas.height + padding
          ))

        return { particle, points }
      })
      .filter((entry) => entry.points.length > 0)

    return this.projectedParticles
  }

  private drawScalarParticle(
    ctx: CanvasRenderingContext2D,
    canvas: HTMLCanvasElement,
    particle: ScalarParticle,
    x: number,
    y: number,
    time: number,
  ): void {
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.4 + particle.phase * Math.PI * 2)
    const intensity = particle.intensity

    if (particle.kind === 'rain-streak') {
      const length = cssDistanceToCanvasPixels(canvas, 5.5 + intensity * 10)
      const drift = cssDistanceToCanvasPixels(canvas, 1.2 + intensity * 2.8)
      const alpha = 0.12 + intensity * 0.34
      ctx.lineWidth = Math.max(1, cssDistanceToCanvasPixels(canvas, 0.55 + intensity * 0.45))
      ctx.strokeStyle = `rgba(36, 156, 232, ${alpha})`
      ctx.beginPath()
      ctx.moveTo(x - drift * 0.3, y - length * (0.28 + pulse * 0.18))
      ctx.lineTo(x + drift, y + length * 0.42)
      ctx.stroke()

      if (intensity > 0.62) {
        const drop = cssDistanceToCanvasPixels(canvas, 1.1 + intensity * 1.5)
        ctx.fillStyle = `rgba(210, 246, 255, ${0.10 + intensity * 0.22})`
        ctx.beginPath()
        ctx.ellipse(x + drift * 0.75, y + length * 0.24, drop * 0.55, drop, -0.35, 0, Math.PI * 2)
        ctx.fill()
      }
      return
    }

    if (particle.kind === 'cloud-drift') {
      const width = cssDistanceToCanvasPixels(canvas, 10 + intensity * 18)
      const lift = cssDistanceToCanvasPixels(canvas, 2.2 + intensity * 4.2)
      const drift = Math.sin(time * 0.72 + particle.phase * Math.PI * 2) * cssDistanceToCanvasPixels(canvas, 4.2)
      const alpha = 0.08 + intensity * 0.22

      ctx.lineWidth = Math.max(1, cssDistanceToCanvasPixels(canvas, 0.7 + intensity * 0.55))
      ctx.strokeStyle = `rgba(76, 88, 98, ${alpha})`
      ctx.beginPath()
      ctx.moveTo(x - width * 0.52 + drift, y + lift * 0.18)
      ctx.bezierCurveTo(x - width * 0.34 + drift, y - lift * 0.72, x - width * 0.14 + drift, y - lift * 0.78, x + drift, y - lift * 0.24)
      ctx.bezierCurveTo(x + width * 0.18 + drift, y - lift * 1.02, x + width * 0.42 + drift, y - lift * 0.44, x + width * 0.54 + drift, y + lift * 0.04)
      ctx.stroke()

      if (intensity > 0.62) {
        ctx.lineWidth = Math.max(1, cssDistanceToCanvasPixels(canvas, 0.52))
        ctx.strokeStyle = `rgba(246, 248, 247, ${0.12 + intensity * 0.20})`
        ctx.beginPath()
        ctx.moveTo(x - width * 0.36 + drift, y - lift * 0.52)
        ctx.bezierCurveTo(x - width * 0.12 + drift, y - lift * 1.18, x + width * 0.22 + drift, y - lift * 1.10, x + width * 0.42 + drift, y - lift * 0.36)
        ctx.stroke()
      }
      return
    }

    if (particle.kind === 'pressure-pulse') {
      const radius = cssDistanceToCanvasPixels(canvas, 3 + intensity * 14 + pulse * 5)
      ctx.lineWidth = Math.max(1, cssDistanceToCanvasPixels(canvas, 0.8 + intensity * 0.7))
      ctx.strokeStyle = `rgba(86, 82, 180, ${0.08 + intensity * 0.26 * (1 - pulse * 0.25)})`
      ctx.beginPath()
      ctx.arc(x, y, radius, 0, Math.PI * 2)
      ctx.stroke()
      return
    }

    if (particle.kind === 'wave-ripple') {
      const width = cssDistanceToCanvasPixels(canvas, 8 + intensity * 22)
      const height = cssDistanceToCanvasPixels(canvas, 2 + intensity * 7)
      const phase = time * (1.4 + intensity * 1.2) + particle.phase * Math.PI * 2
      const drift = Math.sin(phase) * cssDistanceToCanvasPixels(canvas, 2.8)

      ctx.lineWidth = Math.max(1, cssDistanceToCanvasPixels(canvas, 0.8 + intensity * 0.95))
      ctx.strokeStyle = `rgba(235, 252, 255, ${0.12 + intensity * 0.42})`
      ctx.beginPath()
      ctx.moveTo(x - width * 0.5 + drift, y)
      ctx.quadraticCurveTo(x - width * 0.25, y - height, x, y)
      ctx.quadraticCurveTo(x + width * 0.25, y + height, x + width * 0.5 + drift, y)
      ctx.stroke()

      if (intensity > 0.62) {
        ctx.lineWidth = Math.max(1, cssDistanceToCanvasPixels(canvas, 0.65))
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.18 + intensity * 0.36})`
        ctx.beginPath()
        ctx.moveTo(x - width * 0.34, y - height * 0.85)
        ctx.quadraticCurveTo(x, y - height * 1.55, x + width * 0.34, y - height * 0.85)
        ctx.stroke()
      }
      return
    }

    const height = cssDistanceToCanvasPixels(canvas, 5 + intensity * 12)
    const wave = Math.sin(time * 3 + particle.phase * Math.PI * 2) * cssDistanceToCanvasPixels(canvas, 2.2)
    ctx.lineWidth = Math.max(1, cssDistanceToCanvasPixels(canvas, 0.85 + intensity * 0.45))
    ctx.strokeStyle = `rgba(199, 74, 32, ${0.10 + intensity * 0.30})`
    ctx.beginPath()
    ctx.moveTo(x - wave, y + height * 0.45)
    ctx.bezierCurveTo(x + wave, y + height * 0.1, x - wave, y - height * 0.12, x + wave * 0.4, y - height * 0.55)
    ctx.stroke()
  }

  private clearParticles(): void {
    this.particleContext?.clearRect(0, 0, this.context.particleCanvas.width, this.context.particleCanvas.height)
  }

  private createProjectedHeatmapGeometry(meta: WeatherGridMeta, longitudeOffset: number): THREE.BufferGeometry {
    const segmentX = Math.min(144, Math.max(64, (meta.nx - 1) * 10))
    const segmentY = Math.min(96, Math.max(42, (meta.ny - 1) * 10))
    const vertexCount = (segmentX + 1) * (segmentY + 1)
    const positions = new Float32Array(vertexCount * 3)
    const uvs = new Float32Array(vertexCount * 2)
    const indices: number[] = []
    let vertex = 0

    for (let y = 0; y <= segmentY; y += 1) {
      const v = y / segmentY
      const lat = meta.north - (meta.north - meta.south) * v

      for (let x = 0; x <= segmentX; x += 1) {
        const u = x / segmentX
        const lon = meta.west + (meta.east - meta.west) * u + longitudeOffset
        const projected = this.context.map.project([lon, clampMercatorLatitude(lat)])
        const positionOffset = vertex * 3
        const uvOffset = vertex * 2

        positions[positionOffset] = projected.x
        positions[positionOffset + 1] = projected.y
        positions[positionOffset + 2] = 0
        uvs[uvOffset] = u
        uvs[uvOffset + 1] = 1 - v
        vertex += 1
      }
    }

    for (let y = 0; y < segmentY; y += 1) {
      for (let x = 0; x < segmentX; x += 1) {
        const topLeft = y * (segmentX + 1) + x
        const topRight = topLeft + 1
        const bottomLeft = topLeft + segmentX + 1
        const bottomRight = bottomLeft + 1
        indices.push(topLeft, bottomLeft, topRight, topRight, bottomLeft, bottomRight)
      }
    }

    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
    geometry.setIndex(indices)
    geometry.computeBoundingBox()
    return geometry
  }
}

function now(): number {
  return typeof performance === 'undefined' ? Date.now() : performance.now()
}

function waveFieldFragmentShader(): string {
  return weatherFieldFragmentShader.replace(
    '    return vec4(blendRamp(tone,\n      vec3(0.12, 0.26, 0.72),',
    `    if (uRampId > 4.5) {
      float swell = fbm(vUv * vec2(14.0, 8.0) + vec2(uTime * 0.012, uTime * 0.006));
      float chop = fbm(vUv * vec2(54.0, 30.0) + swell * 2.1);
      float crest = smoothstep(0.62, 0.96, tone + (chop - 0.48) * 0.28 + detail * 1.35);
      float lowFade = smoothstep(0.018, 0.11, absoluteT);
      float waveTone = clamp(tone + (swell - 0.5) * 0.18 + (chop - 0.5) * 0.16 + crest * 0.20, 0.0, 1.0);
      vec3 waves = blendRamp(waveTone,
        vec3(0.00, 0.42, 0.58),
        vec3(0.00, 0.66, 0.86),
        vec3(0.13, 0.26, 0.88),
        vec3(0.56, 0.18, 0.84),
        vec3(0.98, 0.98, 0.94)
      );
      waves = screenBlend(waves, vec3(0.92, 1.0, 1.0), crest * 0.58);
      return vec4(waves, lowFade * (0.34 + 0.54 * smoothstep(0.08, 0.84, waveTone)));
    }

    return vec4(blendRamp(tone,
      vec3(0.12, 0.26, 0.72),`,
  )
}

function meshGeometryBounds(geometry: THREE.BufferGeometry): { x: number; y: number; width: number; height: number } {
  geometry.computeBoundingBox()
  const box = geometry.boundingBox
  if (!box) return { x: 0, y: 0, width: 0, height: 0 }

  return {
    x: (box.min.x + box.max.x) / 2,
    y: (box.min.y + box.max.y) / 2,
    width: box.max.x - box.min.x,
    height: box.max.y - box.min.y,
  }
}
