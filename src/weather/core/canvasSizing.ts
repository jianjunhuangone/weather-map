import { weatherRenderPixelRatio } from './renderBudget'
import type { PerformanceLevel } from '../../types/weather'

export interface WeatherCanvasSize {
  width: number
  height: number
  pixelRatio: number
  backingWidth: number
  backingHeight: number
}

export function computeWeatherCanvasSize(
  width: number,
  height: number,
  devicePixelRatio: number,
  performanceLevel: PerformanceLevel = 'auto',
): WeatherCanvasSize {
  const safeWidth = Math.max(1, Math.floor(width))
  const safeHeight = Math.max(1, Math.floor(height))
  const pixelRatio = weatherRenderPixelRatio(devicePixelRatio, safeWidth, safeHeight, performanceLevel)

  return {
    width: safeWidth,
    height: safeHeight,
    pixelRatio,
    backingWidth: Math.max(1, Math.floor(safeWidth * pixelRatio)),
    backingHeight: Math.max(1, Math.floor(safeHeight * pixelRatio)),
  }
}

export function measureWeatherCanvasSize(
  host: HTMLElement,
  devicePixelRatio: number,
  performanceLevel: PerformanceLevel = 'auto',
): WeatherCanvasSize {
  const rect = host.getBoundingClientRect()
  return computeWeatherCanvasSize(rect.width || host.clientWidth, rect.height || host.clientHeight, devicePixelRatio, performanceLevel)
}

export function applyWeatherCanvasSize(canvas: HTMLCanvasElement, size: WeatherCanvasSize): void {
  if (canvas.width !== size.backingWidth) canvas.width = size.backingWidth
  if (canvas.height !== size.backingHeight) canvas.height = size.backingHeight
}
