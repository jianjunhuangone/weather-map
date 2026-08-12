import { contours } from 'd3-contour'
import type { WeatherGridMeta } from '../../types/weather'

export function createPressureContourGeoJson(
  data: ArrayLike<number>,
  meta: WeatherGridMeta,
  interval: number,
): GeoJSON.FeatureCollection {
  let min = Number.POSITIVE_INFINITY
  let max = Number.NEGATIVE_INFINITY

  for (let index = 0; index < data.length; index += 1) {
    const value = data[index]
    if (!Number.isFinite(value) || value === meta.noData) continue
    min = Math.min(min, value)
    max = Math.max(max, value)
  }

  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    return {
      type: 'FeatureCollection',
      features: [],
    }
  }

  const thresholds = pressureThresholds(min, max, interval)
  const contourGenerator = contours()
    .size([meta.nx, meta.ny])
    .thresholds(thresholds)
    .smooth(true)

  const features = contourGenerator(Array.from(data)).flatMap((contour) => {
    return contour.coordinates.map((polygon) => ({
      type: 'Feature' as const,
      properties: {
        value: contour.value,
      },
      geometry: {
        type: 'MultiLineString' as const,
        coordinates: polygon.map((ring) => ring.map(([x, y]) => gridPointToLngLat(x, y, meta))),
      },
    }))
  })

  return {
    type: 'FeatureCollection',
    features,
  }
}

export function pressureThresholds(min: number, max: number, interval: number): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || !Number.isFinite(interval) || interval <= 0) return []

  const start = Math.ceil(min / interval) * interval
  const stop = Math.floor(max / interval) * interval
  const thresholds: number[] = []

  for (let value = start; value <= stop; value += interval) {
    thresholds.push(value)
  }

  return thresholds
}

function gridPointToLngLat(x: number, y: number, meta: WeatherGridMeta): [number, number] {
  const lon = meta.west + (x / Math.max(1, meta.nx - 1)) * (meta.east - meta.west)
  const lat = meta.north - (y / Math.max(1, meta.ny - 1)) * (meta.north - meta.south)
  return [lon, lat]
}
