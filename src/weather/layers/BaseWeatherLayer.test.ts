import { describe, expect, it } from 'vitest'
import {
  MERCATOR_LATITUDE_LIMIT,
  clampMercatorLatitude,
  worldCopyLongitudeOffsets,
  wrapLongitudeForWeatherGrid,
} from './BaseWeatherLayer'

describe('weather layer projection helpers', () => {
  it('clamps weather bounds to the Web Mercator latitude range', () => {
    expect(clampMercatorLatitude(90)).toBe(MERCATOR_LATITUDE_LIMIT)
    expect(clampMercatorLatitude(-90)).toBe(-MERCATOR_LATITUDE_LIMIT)
    expect(clampMercatorLatitude(31.2)).toBe(31.2)
  })

  it('aligns scalar fields with the visible MapLibre world copy', () => {
    expect(worldCopyLongitudeOffsets(-180, 180, 112.5)).toEqual([-360, 0, 360])
    expect(worldCopyLongitudeOffsets(-180, 180, 410)).toEqual([0, 360, 720])
  })

  it('keeps regional grids repeatable when the map is panned into adjacent world copies', () => {
    expect(worldCopyLongitudeOffsets(110, 120, 115)).toEqual([-360, 0, 360])
    expect(worldCopyLongitudeOffsets(110, 120, 475)).toEqual([0, 360, 720])
  })

  it('wraps particle sampling longitudes back into the weather grid copy', () => {
    expect(wrapLongitudeForWeatherGrid(190, -180, 180)).toBe(-170)
    expect(wrapLongitudeForWeatherGrid(475, 110, 120)).toBe(115)
  })
})
