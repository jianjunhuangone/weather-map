import * as THREE from 'three'
import type { ScalarWeatherGrid, WeatherGridMeta, WindGrid } from '../../types/weather'
import { WEATHER_RAMPS } from './colorRamps'

export function createScalarDataTexture(grid: ScalarWeatherGrid): THREE.DataTexture {
  return createDataTexture(grid.data, grid.meta)
}

export function createWindSpeedDataTexture(grid: WindGrid): THREE.DataTexture {
  const speed = new Array<number>(grid.meta.nx * grid.meta.ny)

  for (let index = 0; index < speed.length; index += 1) {
    const u = grid.u[index] ?? grid.meta.noData
    const v = grid.v[index] ?? grid.meta.noData
    speed[index] = u === grid.meta.noData || v === grid.meta.noData ? grid.meta.noData : Math.hypot(u, v)
  }

  return createDataTexture(speed, grid.meta)
}

export function encodeWeatherTextureValues(data: ArrayLike<number>, meta: WeatherGridMeta): Uint8Array {
  const ramp = WEATHER_RAMPS[meta.variable]
  const { width, height } = weatherTextureDimensions(meta)
  const encoded = new Uint8Array(width * height * 4)
  const range = Math.max(0.0001, ramp.max - ramp.min)

  for (let y = 0; y < meta.ny; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const sourceX = x === meta.nx ? 0 : x
      const sourceIndex = y * meta.nx + sourceX
      const value = data[sourceIndex] ?? meta.noData
      const offset = (y * width + x) * 4

      if (!Number.isFinite(value) || value === meta.noData) {
        encoded[offset + 3] = 0
        continue
      }

      const normalized = Math.min(1, Math.max(0, (value - ramp.min) / range))
      const quantized = Math.round(normalized * 65535)
      encoded[offset] = (quantized >> 8) & 255
      encoded[offset + 1] = quantized & 255
      encoded[offset + 2] = Math.round(normalized * 255)
      encoded[offset + 3] = 255
    }
  }

  return encoded
}

function createDataTexture(data: ArrayLike<number>, meta: WeatherGridMeta): THREE.DataTexture {
  const { width, height } = weatherTextureDimensions(meta)
  const texture = new THREE.DataTexture(encodeWeatherTextureValues(data, meta), width, height, THREE.RGBAFormat, THREE.UnsignedByteType)
  texture.needsUpdate = true
  texture.flipY = false
  texture.unpackAlignment = 1
  texture.minFilter = meta.variable === 'waves' ? THREE.NearestFilter : THREE.LinearFilter
  texture.magFilter = meta.variable === 'waves' ? THREE.NearestFilter : THREE.LinearFilter
  texture.wrapS = THREE.ClampToEdgeWrapping
  texture.wrapT = THREE.ClampToEdgeWrapping
  return texture
}

export function weatherTextureDimensions(meta: WeatherGridMeta): { width: number; height: number } {
  return {
    width: meta.nx + (usesGlobalLongitudeWrap(meta) ? 1 : 0),
    height: meta.ny,
  }
}

export function usesGlobalLongitudeWrap(meta: WeatherGridMeta): boolean {
  return meta.nx > 1 && Math.abs(meta.east - meta.west) >= 359
}
