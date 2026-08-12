import type { ScalarWeatherGrid } from '../../types/weather'
import { WEATHER_RAMPS } from './colorRamps'

export interface ScalarVisualRange {
  min: number
  max: number
  localContrast: number
  colorCurve: number
}

export function scalarVisualRange(grid: ScalarWeatherGrid): ScalarVisualRange {
  const ramp = WEATHER_RAMPS[grid.meta.variable]
  const values = Array.from(grid.data)
    .filter((value) => Number.isFinite(value) && value !== grid.meta.noData)
    .sort((a, b) => a - b)

  if (!values.length) {
    return {
      min: ramp.min,
      max: ramp.max,
      localContrast: ramp.localContrast,
      colorCurve: ramp.colorCurve,
    }
  }

  const { lowPercentile, highPercentile } = visualPercentiles(grid.meta.variable)
  const low = percentile(values, lowPercentile)
  const high = percentile(values, highPercentile)
  const expanded = expandRange(low, high, ramp.visualMinSpan, ramp.min, ramp.max)

  return {
    min: expanded.min,
    max: expanded.max,
    localContrast: ramp.localContrast,
    colorCurve: ramp.colorCurve,
  }
}

function visualPercentiles(variable: ScalarWeatherGrid['meta']['variable']): { lowPercentile: number; highPercentile: number } {
  if (variable === 'temperature') return { lowPercentile: 0.03, highPercentile: 0.97 }
  if (variable === 'rain') return { lowPercentile: 0.08, highPercentile: 0.985 }
  if (variable === 'clouds') return { lowPercentile: 0.18, highPercentile: 0.92 }
  if (variable === 'pressure') return { lowPercentile: 0.04, highPercentile: 0.96 }
  return { lowPercentile: 0.06, highPercentile: 0.94 }
}

function percentile(sortedValues: number[], amount: number): number {
  if (sortedValues.length === 1) return sortedValues[0]
  const index = Math.min(sortedValues.length - 1, Math.max(0, amount * (sortedValues.length - 1)))
  const lower = Math.floor(index)
  const upper = Math.ceil(index)
  const t = index - lower
  return lerp(sortedValues[lower], sortedValues[upper], t)
}

function expandRange(
  min: number,
  max: number,
  minSpan: number,
  hardMin: number,
  hardMax: number,
): { min: number; max: number } {
  if (!Number.isFinite(min) || !Number.isFinite(max) || min > max) {
    return { min: hardMin, max: hardMax }
  }

  const hardSpan = Math.max(0.0001, hardMax - hardMin)
  const targetSpan = Math.min(hardSpan, Math.max(0.0001, minSpan))
  const span = Math.max(0.0001, max - min)

  if (span >= targetSpan) {
    return {
      min: clamp(min, hardMin, hardMax),
      max: clamp(max, hardMin, hardMax),
    }
  }

  const center = (min + max) / 2
  let expandedMin = center - targetSpan / 2
  let expandedMax = center + targetSpan / 2

  if (expandedMin < hardMin) {
    expandedMax += hardMin - expandedMin
    expandedMin = hardMin
  }

  if (expandedMax > hardMax) {
    expandedMin -= expandedMax - hardMax
    expandedMax = hardMax
  }

  return {
    min: clamp(expandedMin, hardMin, hardMax),
    max: clamp(expandedMax, hardMin, hardMax),
  }
}

function lerp(start: number, end: number, amount: number): number {
  return start + (end - start) * amount
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
