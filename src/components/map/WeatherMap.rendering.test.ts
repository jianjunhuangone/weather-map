import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const weatherMapSource = readFileSync(
  fileURLToPath(new URL('./WeatherMap.vue', import.meta.url)),
  'utf8',
)

describe('WeatherMap weather canvas compositing', () => {
  it('keeps the WebGL weather canvas independently visible for weather-only validation', () => {
    expect(weatherMapSource).toContain('mix-blend-mode: normal')
    expect(weatherMapSource).not.toContain('mix-blend-mode: multiply')
  })

  it('freezes pan-time label sync and pauses weather overlay work until moveend', () => {
    expect(weatherMapSource).toContain('setWeatherCanvasesInteractionPaused(true)')
    expect(weatherMapSource).toContain('setWeatherCanvasesInteractionPaused(false)')
    expect(weatherMapSource).toContain("weatherCanvas.value.style.display = canvasDisplay")
    expect(weatherMapSource).toContain("labelMapRoot.value.style.visibility = labelVisibility")
    expect(weatherMapSource).toContain('overlay?.setMapMoving(true)')
    expect(weatherMapSource).toContain('overlay?.setMapMoving(false)')
    expect(weatherMapSource).toContain('pendingOverlaySync = true')
    expect(weatherMapSource).not.toContain('scheduleReferenceMapMoveSync()')
    expect(weatherMapSource).not.toContain('overlay?.syncMapView()')
  })

  it('exposes and clears a global map-moving signal for app-wide UI throttling', () => {
    expect(weatherMapSource).toContain("const MAP_MOVING_BODY_CLASS = 'map-cloud-map-moving'")
    expect(weatherMapSource).toContain("const MAP_MOVING_EVENT = 'map-cloud-map-moving-change'")
    expect(weatherMapSource).toContain('document.body.classList.add(MAP_MOVING_BODY_CLASS)')
    expect(weatherMapSource).toContain('document.body.classList.remove(MAP_MOVING_BODY_CLASS)')
    expect(weatherMapSource).toContain('document.dispatchEvent(new CustomEvent(MAP_MOVING_EVENT')
    expect(weatherMapSource).toContain('clearGlobalMapMovingState()')
    expect(weatherMapSource).not.toContain('MAP_MOVE_IDLE_MS')
    expect(weatherMapSource).not.toContain('mapMoveIdleTimer')
  })

  it('keeps MapLibre canvases in performance mode for drag smoke tests', () => {
    expect(weatherMapSource).toContain('preserveDrawingBuffer: false')
    expect(weatherMapSource).not.toContain('preserveDrawingBuffer: true')
  })

  it('uses constructor-only MapLibre pixel ratio budget and avoids runtime drag switching', () => {
    expect(weatherMapSource).toContain("import { mapLibrePixelRatioBudget } from './mapRenderBudget'")
    expect(weatherMapSource).toContain('pixelRatio: mapPixelRatios.mapIdle')
    expect(weatherMapSource).toContain('pixelRatio: mapPixelRatios.labelIdle')
    expect(weatherMapSource).not.toContain('applyMapPixelRatioMode')
    expect(weatherMapSource).not.toContain('map.setPixelRatio(')
    expect(weatherMapSource).not.toContain('labelMap.setPixelRatio(')
  })

  it('routes radar through a MapLibre raster overlay without covering labels with WebGL canvases', () => {
    expect(weatherMapSource).toContain('new TileRasterOverlayController(map)')
    expect(weatherMapSource).toContain('props.rasterOverlay ?? null')
    expect(weatherMapSource).not.toContain('WeatherDataManager.getRasterOverlay')
    expect(weatherMapSource).toContain('rasterOverlay?.syncMapStyle()')
    expect(weatherMapSource).toContain('rasterOverlay?.dispose()')
    expect(weatherMapSource).toContain('rasterOverlay: rasterOverlay?.debugState() ?? null')
    expect(weatherMapSource).toContain('isRasterWeatherLayer(props.activeLayer) ?')
    expect(weatherMapSource).toContain("overlay.setActiveLayer('wind')")
  })

  it('accepts a desktop performance level prop and forwards it to the weather overlay budget', () => {
    expect(weatherMapSource).toContain('performanceLevel?: PerformanceLevel')
    expect(weatherMapSource).toContain('props.performanceLevel')
    expect(weatherMapSource).toContain('overlay.setPerformanceLevel(currentPerformanceLevel())')
    expect(weatherMapSource).toContain('measureWeatherCanvasSize(mapRoot.value, window.devicePixelRatio || 1, currentPerformanceLevel())')
  })

  it('guards overlay grid loading so temperature rendering cannot use wrong-unit grids', () => {
    expect(weatherMapSource).toContain("import { isRenderableGridForLayer } from '../../weather/core/gridCompatibility'")
    expect(weatherMapSource).toContain('if (isRenderableGridForLayer(props.grid, activeLayer))')
    expect(weatherMapSource).not.toContain('props.grid.meta.variable === activeLayer')
  })
})
