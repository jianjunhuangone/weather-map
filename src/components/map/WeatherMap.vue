<script setup lang="ts">
import 'maplibre-gl/dist/maplibre-gl.css'
import { LocateFixed, Minus, Plus } from '@lucide/vue'
import * as maplibregl from 'maplibre-gl'
import mapLibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { WeatherOverlayController } from '../../weather/WeatherOverlayController'
import {
  applyWeatherCanvasSize,
  measureWeatherCanvasSize,
  type WeatherCanvasSize,
} from '../../weather/core/canvasSizing'
import { isRenderableGridForLayer } from '../../weather/core/gridCompatibility'
import {
  isGridWeatherVariable,
  type PerformanceLevel,
  type RasterOverlayMeta,
  type Region,
  type ScreenPoint,
  type WeatherGrid,
  type WeatherLayerId,
  type WeatherMapClick,
} from '../../types/weather'
import {
  TileRasterOverlayController,
  isRasterWeatherLayer,
} from '../../weather/tileRasterOverlayController'
import {
  resolveTileRasterOverlayConfig,
  resolveTileRasterOverlayConfigFromMeta,
} from '../../weather/tileRasterOverlayMetadata'
import {
  OPENFREEMAP_STYLE_FALLBACKS,
  createReferenceOverlayStyle,
  loadPrimaryOpenFreeMapStyle,
  weatherBlankStyle,
  weatherLightStyle,
} from './weatherLightStyle'
import { mapLibrePixelRatioBudget } from './mapRenderBudget'

const props = defineProps<{
  activeLayer: WeatherLayerId
  grid: WeatherGrid | null
  rasterOverlay?: RasterOverlayMeta | null
  performanceLevel?: PerformanceLevel
  opacity: number
  particlesEnabled: boolean
  isolinesEnabled: boolean
  mapTarget: Region | null
  inspectionPoint: { lon: number; lat: number } | null
}>()

const emit = defineEmits<{
  'map-click': [WeatherMapClick]
  'map-move': [{ lng: number; lat: number }]
  'inspection-anchor': [ScreenPoint | null]
}>()

const mapRoot = ref<HTMLDivElement | null>(null)
const labelMapRoot = ref<HTMLDivElement | null>(null)
const weatherCanvas = ref<HTMLCanvasElement | null>(null)
const particleCanvas = ref<HTMLCanvasElement | null>(null)

let map: maplibregl.Map | null = null
let labelMap: maplibregl.Map | null = null
let overlay: WeatherOverlayController | null = null
let rasterOverlay: TileRasterOverlayController | null = null
let resizeObserver: ResizeObserver | null = null
let centerTimer = 0
let styleFallbackTimer = 0
let canvasResizeFrame = 0
let styleFallbackIndex = 0
let tileErrorCount = 0
let mapStyleReady = false
let initialGridFitDone = false
let mapInteractionMoving = false
let pendingOverlaySync = false

const MAP_MOVING_BODY_CLASS = 'map-cloud-map-moving'
const MAP_MOVING_EVENT = 'map-cloud-map-moving-change'

maplibregl.setWorkerUrl(mapLibreWorkerUrl)

onMounted(() => {
  scheduleWeatherCanvasResize()
  void initializeMap()
})

async function initializeMap(): Promise<void> {
  if (!mapRoot.value || !labelMapRoot.value || !weatherCanvas.value || !particleCanvas.value) return

  ensureResizeObserver()
  resizeWeatherOverlay()

  const style = await loadPrimaryOpenFreeMapStyle()

  if (!mapRoot.value || !labelMapRoot.value || !weatherCanvas.value || !particleCanvas.value) return
  const mapPixelRatios = currentMapPixelRatioBudget()

  map = new maplibregl.Map({
    container: mapRoot.value,
    style,
    pixelRatio: mapPixelRatios.mapIdle,
    center: [112.5, 31.2],
    zoom: 3,
    minZoom: 1.2,
    maxZoom: 11,
    pitch: 0,
    bearing: 0,
    attributionControl: false,
    canvasContextAttributes: {
      preserveDrawingBuffer: false,
    },
  })

  labelMap = new maplibregl.Map({
    container: labelMapRoot.value,
    style: createReferenceStyle(style),
    pixelRatio: mapPixelRatios.labelIdle,
    center: [112.5, 31.2],
    zoom: 3,
    minZoom: 1.2,
    maxZoom: 11,
    pitch: 0,
    bearing: 0,
    interactive: false,
    attributionControl: false,
    canvasContextAttributes: {
      preserveDrawingBuffer: false,
    },
  })

  rasterOverlay = new TileRasterOverlayController(map)
  map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right')
  scheduleStyleFallback()
  ensureOverlay()
  resizeWeatherOverlay()
  scheduleMapRepaint()

  map.on('load', () => {
    markStyleReady()
    ensureOverlay()
    resizeWeatherOverlay()
    syncOverlay()
    syncReferenceMap()
    scheduleMapRepaint()
    flyToTargetRegion()
  })

  map.on('style.load', () => {
    markStyleReady()
    ensureOverlay()
    resizeWeatherOverlay()
    overlay?.syncMapStyle()
    rasterOverlay?.syncMapStyle()
    syncReferenceMap()
    scheduleMapRepaint()
  })

  map.on('styledata', () => {
    ensureOverlay()
    resizeWeatherOverlay()
    overlay?.syncMapStyle()
    rasterOverlay?.syncMapStyle()
  })

  map.on('error', (event: maplibregl.ErrorEvent) => {
    handleMapError(event.error)
  })

  map.on('click', (event: maplibregl.MapMouseEvent) => {
    emit('map-click', {
      lng: event.lngLat.lng,
      lat: event.lngLat.lat,
      x: event.point.x,
      y: event.point.y,
    })
  })

  map.on('movestart', () => {
    beginMapInteraction()
  })

  map.on('move', () => {
    handleMapMove()
  })

  map.on('resize', () => {
    labelMap?.resize()
    resizeWeatherOverlay()
    syncReferenceMap()
  })

  map.on('moveend', () => {
    endMapInteraction()
  })

  map.on('idle', () => {
    if (mapInteractionMoving) {
      endMapInteraction()
      return
    }
    resizeWeatherOverlay()
    syncReferenceMap()
  })

  ensureResizeObserver()
}

watch(
  () => [
    props.activeLayer,
    props.grid,
    props.rasterOverlay,
    props.performanceLevel,
    props.opacity,
    props.particlesEnabled,
    props.isolinesEnabled,
  ] as const,
  () => syncOverlay(),
  { deep: false },
)

watch(
  () => props.mapTarget?.regionKey,
  () => flyToTargetRegion(),
)

watch(
  () => props.inspectionPoint,
  () => updateInspectionAnchor(),
  { deep: false },
)

onBeforeUnmount(() => {
  window.clearTimeout(centerTimer)
  window.clearTimeout(styleFallbackTimer)
  window.cancelAnimationFrame(canvasResizeFrame)
  resizeObserver?.disconnect()
  clearGlobalMapMovingState()
  overlay?.dispose()
  overlay = null
  rasterOverlay?.dispose()
  rasterOverlay = null
  labelMap?.remove()
  labelMap = null
  map?.remove()
  map = null
  const debugWindow = window as typeof window & { __MAP_CLOUD_WEATHER_DEBUG__?: unknown }
  delete debugWindow.__MAP_CLOUD_WEATHER_DEBUG__
})

function ensureOverlay(): void {
  if (overlay || !map || !weatherCanvas.value || !particleCanvas.value) return

  const size = resizeWeatherOverlay()
  overlay = new WeatherOverlayController(map, weatherCanvas.value, particleCanvas.value)
  overlay.setPerformanceLevel(currentPerformanceLevel())
  if (size) overlay.resize(size)
  exposeWeatherDebug()
  syncOverlay()
}

function syncOverlay(): void {
  if (mapInteractionMoving) {
    pendingOverlaySync = true
    return
  }

  syncRasterOverlay()

  if (!overlay) {
    updateWeatherCanvasPresentation()
    return
  }

  const activeLayer = props.activeLayer

  overlay.setPerformanceLevel(currentPerformanceLevel())
  updateWeatherCanvasPresentation()

  if (isRasterWeatherLayer(activeLayer)) {
    overlay.setActiveLayer('wind')
    overlay.setParticlesEnabled(false)
    overlay.setIsolinesEnabled(false)
    return
  }

  if (!isGridWeatherVariable(activeLayer)) return

  overlay.setActiveLayer(activeLayer)
  overlay.setOpacity(props.opacity)
  overlay.setParticlesEnabled(props.particlesEnabled)
  overlay.setIsolinesEnabled(props.isolinesEnabled)

  if (isRenderableGridForLayer(props.grid, activeLayer)) {
    overlay.loadGrid(props.grid)
    fitInitialGridToViewport(props.grid)
  }
}

function syncRasterOverlay(): void {
  const activeLayer = props.activeLayer
  const metaConfig = isRasterWeatherLayer(activeLayer)
    ? resolveTileRasterOverlayConfigFromMeta(activeLayer, props.rasterOverlay ?? null)
    : null

  rasterOverlay?.setActiveLayer(activeLayer, metaConfig ?? resolveTileRasterOverlayConfig(activeLayer), props.opacity)
}

function exposeWeatherDebug(): void {
  const debugWindow = window as typeof window & {
    __MAP_CLOUD_WEATHER_DEBUG__?: {
      state: () => unknown
      forceRender: () => void
    }
  }

  debugWindow.__MAP_CLOUD_WEATHER_DEBUG__ = {
    state: () => ({
      ...(overlay?.debugState() ?? {}),
      activeLayer: props.activeLayer,
      rasterOverlay: rasterOverlay?.debugState() ?? null,
    }),
    forceRender: () => overlay?.render(),
  }
}

function ensureResizeObserver(): void {
  if (resizeObserver || !mapRoot.value) return

  resizeObserver = new ResizeObserver(() => {
    map?.resize()
    labelMap?.resize()
    ensureOverlay()
    resizeWeatherOverlay()
    syncReferenceMap()
  })
  resizeObserver.observe(mapRoot.value)
}

function resizeWeatherOverlay(): WeatherCanvasSize | null {
  if (!mapRoot.value || !weatherCanvas.value || !particleCanvas.value) return null

  const size = measureWeatherCanvasSize(mapRoot.value, window.devicePixelRatio || 1, currentPerformanceLevel())

  if (overlay) {
    overlay.resize(size)
  } else {
    applyWeatherCanvasSize(weatherCanvas.value, size)
    applyWeatherCanvasSize(particleCanvas.value, size)
  }

  return size
}

function scheduleWeatherCanvasResize(): void {
  window.cancelAnimationFrame(canvasResizeFrame)
  canvasResizeFrame = window.requestAnimationFrame(() => {
    canvasResizeFrame = 0
    resizeWeatherOverlay()
  })
}

function handleMapMove(): void {
  beginMapInteraction()
}

function beginMapInteraction(): void {
  if (mapInteractionMoving) return
  mapInteractionMoving = true
  setGlobalMapMovingState(true)
  setWeatherCanvasesInteractionPaused(true)
  overlay?.setMapMoving(true)
}

function endMapInteraction(): void {
  if (!mapInteractionMoving) return
  mapInteractionMoving = false
  setGlobalMapMovingState(false)
  setWeatherCanvasesInteractionPaused(false)
  resizeWeatherOverlay()
  syncReferenceMap()
  if (pendingOverlaySync) {
    pendingOverlaySync = false
    syncOverlay()
  }
  overlay?.setMapMoving(false)
  updateInspectionAnchor()
  emitMapCenter()
}

function flyToTargetRegion(): void {
  if (!map || !props.mapTarget) return
  map.flyTo({
    center: [props.mapTarget.lon, props.mapTarget.lat],
    zoom: Math.max(map.getZoom(), 5.2),
    duration: 850,
    essential: true,
  })
}

function fitInitialGridToViewport(grid: WeatherGrid): void {
  if (!map || initialGridFitDone || props.mapTarget) return

  const { west, south, east, north } = grid.meta
  if (![west, south, east, north].every(Number.isFinite) || west >= east || south >= north) return

  initialGridFitDone = true
  map.fitBounds(
    new maplibregl.LngLatBounds([west, south], [east, north]),
    {
      padding: { top: 104, right: 116, bottom: 154, left: 96 },
      maxZoom: 4.7,
      duration: 650,
      essential: true,
    },
  )
}

function markStyleReady(): void {
  mapStyleReady = true
  tileErrorCount = 0
  window.clearTimeout(styleFallbackTimer)
}

function handleMapError(error: { message?: string }): void {
  const message = error.message || ''
  const isLoadFailure = /openfreemap|style|source|tile|fetch|network|failed|404|403|timeout/i.test(message)
  if (!isLoadFailure) return

  tileErrorCount += 1

  if (!mapStyleReady || tileErrorCount >= 4) {
    switchToNextStyle()
  }
}

function scheduleStyleFallback(): void {
  window.clearTimeout(styleFallbackTimer)
  styleFallbackTimer = window.setTimeout(() => {
    if (!mapStyleReady) switchToNextStyle()
  }, 6500)
}

function switchToNextStyle(): void {
  if (!map) return

  window.clearTimeout(styleFallbackTimer)
  mapStyleReady = false
  tileErrorCount = 0

  const nextStyle = OPENFREEMAP_STYLE_FALLBACKS[styleFallbackIndex] ?? weatherBlankStyle
  styleFallbackIndex += 1
  map.setStyle(nextStyle, { diff: false })
  labelMap?.setStyle(createReferenceStyle(nextStyle), { diff: false })
  rasterOverlay?.syncMapStyle()

  if (typeof nextStyle === 'string') {
    scheduleStyleFallback()
  }
}

function createReferenceStyle(style: maplibregl.StyleSpecification | string): maplibregl.StyleSpecification {
  return createReferenceOverlayStyle(typeof style === 'string' ? weatherLightStyle : style)
}

function syncReferenceMap(): void {
  if (!map || !labelMap) return

  const center = map.getCenter()
  labelMap.jumpTo({
    center: [center.lng, center.lat],
    zoom: map.getZoom(),
    bearing: map.getBearing(),
    pitch: map.getPitch(),
  })
}

function updateInspectionAnchor(): void {
  if (!map || !props.inspectionPoint) {
    emit('inspection-anchor', null)
    return
  }

  const projected = map.project([props.inspectionPoint.lon, props.inspectionPoint.lat])
  emit('inspection-anchor', { x: projected.x, y: projected.y })
}

function emitMapCenter(): void {
  if (!map) return
  const center = map.getCenter()
  emit('map-move', { lng: center.lng, lat: center.lat })
}

function setWeatherCanvasesInteractionPaused(paused: boolean): void {
  updateWeatherCanvasPresentation(paused)
}

function updateWeatherCanvasPresentation(interactionPaused = mapInteractionMoving): void {
  const canvasDisplay = interactionPaused || isRasterWeatherLayer(props.activeLayer) ? 'none' : ''
  const labelVisibility = interactionPaused ? 'hidden' : ''
  if (weatherCanvas.value) weatherCanvas.value.style.display = canvasDisplay
  if (particleCanvas.value) particleCanvas.value.style.display = canvasDisplay
  if (labelMapRoot.value) labelMapRoot.value.style.visibility = labelVisibility
}

function setGlobalMapMovingState(moving: boolean): void {
  if (moving) {
    document.body.classList.add(MAP_MOVING_BODY_CLASS)
  } else {
    document.body.classList.remove(MAP_MOVING_BODY_CLASS)
  }
  document.dispatchEvent(new CustomEvent(MAP_MOVING_EVENT, { detail: { moving } }))
}

function clearGlobalMapMovingState(): void {
  if (!document.body.classList.contains(MAP_MOVING_BODY_CLASS)) return
  setGlobalMapMovingState(false)
}

function currentMapPixelRatioBudget(): ReturnType<typeof mapLibrePixelRatioBudget> {
  const rect = mapRoot.value?.getBoundingClientRect()
  return mapLibrePixelRatioBudget(
    rect?.width || mapRoot.value?.clientWidth || 1,
    rect?.height || mapRoot.value?.clientHeight || 1,
    window.devicePixelRatio || 1,
  )
}

function currentPerformanceLevel(): PerformanceLevel {
  return props.performanceLevel ?? 'auto'
}


function scheduleMapRepaint(): void {
  requestAnimationFrame(() => {
    map?.resize()
    labelMap?.resize()
    ensureOverlay()
    resizeWeatherOverlay()
    map?.triggerRepaint()
    labelMap?.triggerRepaint()
    syncReferenceMap()
  })
}

function zoomIn(): void {
  map?.zoomIn({ duration: 220 })
}

function zoomOut(): void {
  map?.zoomOut({ duration: 220 })
}

function locateUser(): void {
  if (!navigator.geolocation || !map) return

  navigator.geolocation.getCurrentPosition((position) => {
    map?.flyTo({
      center: [position.coords.longitude, position.coords.latitude],
      zoom: Math.max(map.getZoom(), 6),
      duration: 900,
    })
  })
}
</script>

<template>
  <section class="weather-map" :class="`weather-map--${activeLayer}`" aria-label="交互式天气地图">
    <div ref="mapRoot" class="map-root" />
    <canvas ref="weatherCanvas" class="weather-canvas" aria-hidden="true" />
    <canvas ref="particleCanvas" class="particle-canvas" aria-hidden="true" />
    <div ref="labelMapRoot" class="reference-map-root" aria-hidden="true" />

    <div class="map-controls floating-surface" aria-label="地图控件">
      <button class="icon-button map-button" type="button" aria-label="放大" title="放大" @click="zoomIn">
        <Plus :size="18" />
      </button>
      <button class="icon-button map-button" type="button" aria-label="缩小" title="缩小" @click="zoomOut">
        <Minus :size="18" />
      </button>
      <button class="icon-button map-button" type="button" aria-label="定位当前位置" title="定位当前位置" @click="locateUser">
        <LocateFixed :size="18" />
      </button>
    </div>
  </section>
</template>

<style scoped>
.weather-map,
.map-root,
.reference-map-root,
.weather-canvas,
.particle-canvas {
  position: absolute;
  inset: 0;
}

.weather-map {
  overflow: hidden;
  background: #eef3f6;
}

.map-root {
  z-index: 0;
}

.reference-map-root {
  z-index: 4;
  pointer-events: none;
  background: transparent;
}

.weather-canvas,
.particle-canvas {
  z-index: 2;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.weather-canvas {
  mix-blend-mode: normal;
  opacity: 0.56;
}

.particle-canvas {
  z-index: 3;
  opacity: 0.86;
}

.weather-map--temperature .weather-canvas {
  opacity: 0.88;
}

.weather-map--waves .weather-canvas {
  opacity: 0.86;
}

.weather-map--waves .particle-canvas {
  opacity: 0.92;
}

.weather-map--rain {
  background: #5a5d5f;
}

.weather-map--rain .map-root {
  filter: grayscale(0.86) brightness(0.58) contrast(1.12);
}

.weather-map--rain .weather-canvas {
  opacity: 0.9;
}

.weather-map--rain .particle-canvas {
  opacity: 0.96;
}

:deep(.reference-map-root .maplibregl-canvas) {
  pointer-events: none;
}

.map-controls {
  position: absolute;
  right: 12px;
  bottom: 118px;
  z-index: 10;
  display: grid;
  gap: 6px;
  border-radius: 8px;
  padding: 6px;
}

.map-button {
  width: 34px;
  height: 34px;
}

:deep(.maplibregl-ctrl-attrib) {
  color: rgba(48, 62, 74, 0.72);
  background: rgba(248, 251, 252, 0.72);
}

:deep(.maplibregl-ctrl-attrib a) {
  color: rgba(38, 106, 144, 0.86);
}

@media (max-width: 760px) {
  .map-controls {
    right: 8px;
    bottom: 108px;
  }
}
</style>
