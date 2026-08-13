import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { weatherFieldFragmentShader } from '../../shaders/weatherField'
import type { ScalarWeatherGrid } from '../../types/weather'
import {
  createScalarDataTexture,
  encodeWeatherTextureValues,
  usesGlobalLongitudeWrap,
  weatherTextureDimensions,
} from './gridTexture'

const grid: ScalarWeatherGrid = {
  meta: {
    schemaVersion: '1.0',
    regionKey: 'global',
    provider: 'test',
    model: 'gfs',
    variable: 'temperature',
    level: 'surface',
    run: '2026-08-08T00:00:00Z',
    forecastTime: '2026-08-08T12:00:00Z',
    unit: 'C',
    nx: 2,
    ny: 2,
    west: -180,
    east: 180,
    south: -85,
    north: 85,
    resolution: 1,
    createdAt: '2026-08-08T00:00:00Z',
    expiresAt: '2026-08-09T00:00:00Z',
    noData: -9999,
  },
  data: [-40, 0, 40, -9999],
}

describe('weather grid texture encoding', () => {
  it('uses WebGL-compatible RGBA byte textures for scalar fields', () => {
    const texture = createScalarDataTexture(grid)

    expect(texture.format).toBe(THREE.RGBAFormat)
    expect(texture.type).toBe(THREE.UnsignedByteType)
    expect(texture.image.width).toBe(3)
    expect(texture.image.height).toBe(2)
  })

  it('encodes values into RG and noData into alpha zero', () => {
    const encoded = encodeWeatherTextureValues(grid.data, grid.meta)
    const pixel = (index: number) => Array.from(encoded.slice(index * 4, index * 4 + 4))

    expect(pixel(0)).toEqual([0, 0, 0, 255])
    expect(pixel(1)[2]).toBeGreaterThan(0)
    expect(pixel(1)[2]).toBeLessThan(255)
    expect(pixel(2)).toEqual(pixel(0))
    expect(pixel(3)).toEqual([255, 255, 255, 255])
    expect(pixel(4)).toEqual([0, 0, 0, 0])
    expect(pixel(5)).toEqual(pixel(3))
  })

  it('adds a duplicate first column for global longitude wrap continuity', () => {
    const encoded = encodeWeatherTextureValues(grid.data, grid.meta)
    const { width, height } = weatherTextureDimensions(grid.meta)
    const firstColumn = 0
    const wrapColumn = (width - 1) * 4
    const secondRowFirstColumn = width * 4
    const secondRowWrapColumn = ((height - 1) * width + (width - 1)) * 4

    expect(usesGlobalLongitudeWrap(grid.meta)).toBe(true)
    expect(width).toBe(grid.meta.nx + 1)
    expect(Array.from(encoded.slice(wrapColumn, wrapColumn + 4))).toEqual(
      Array.from(encoded.slice(firstColumn, firstColumn + 4)),
    )
    expect(Array.from(encoded.slice(secondRowWrapColumn, secondRowWrapColumn + 4))).toEqual(
      Array.from(encoded.slice(secondRowFirstColumn, secondRowFirstColumn + 4)),
    )
  })

  it('keeps regional textures at their native width', () => {
    const regionalMeta = { ...grid.meta, west: 100, east: 130 }

    expect(usesGlobalLongitudeWrap(regionalMeta)).toBe(false)
    expect(weatherTextureDimensions(regionalMeta).width).toBe(regionalMeta.nx)
  })

  it('decodes RGBA textures in the shader and discards alpha-zero cells', () => {
    expect(weatherFieldFragmentShader).toContain('decodeGridValue')
    expect(weatherFieldFragmentShader).toContain('sampleColor.a < 0.5')
    expect(weatherFieldFragmentShader).toContain('highByte * 256.0')
  })

  it('encodes fallback waves as visible ocean pixels while keeping land noData transparent', () => {
    const wavesGrid: ScalarWeatherGrid = {
      meta: {
        ...grid.meta,
        variable: 'waves',
        unit: 'm',
        dataSource: 'static-fallback',
        nx: 3,
        ny: 2,
        west: 120,
        east: 126,
        south: 10,
        north: 14,
      },
      data: [0.18, 0.8, -9999, 1.4, 2.8, -9999],
    }

    const encoded = encodeWeatherTextureValues(wavesGrid.data, wavesGrid.meta)
    const pixel = (index: number) => Array.from(encoded.slice(index * 4, index * 4 + 4))

    expect(pixel(0)[3]).toBe(255)
    expect(pixel(1)[3]).toBe(255)
    expect(pixel(2)[3]).toBe(0)
    expect(pixel(4)[2]).toBeGreaterThan(pixel(0)[2])
  })

  it('uses nearest filtering for waves so land noData alpha is not blended inland from ocean cells', () => {
    const wavesGrid: ScalarWeatherGrid = {
      meta: {
        ...grid.meta,
        variable: 'waves',
        unit: 'm',
        nx: 3,
        ny: 2,
        west: 120,
        east: 126,
        south: 10,
        north: 14,
      },
      data: [0.4, -9999, 0.9, 1.2, -9999, 2.8],
    }

    const texture = createScalarDataTexture(wavesGrid)

    expect(texture.minFilter).toBe(THREE.NearestFilter)
    expect(texture.magFilter).toBe(THREE.NearestFilter)
  })
})
