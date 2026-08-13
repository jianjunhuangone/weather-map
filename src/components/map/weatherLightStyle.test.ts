import { describe, expect, it } from 'vitest'
import type { StyleSpecification } from 'maplibre-gl'
import {
  OPENFREEMAP_STYLE_FALLBACKS,
  PRIMARY_OPENFREEMAP_STYLE,
  ensureAbsoluteStyleResourceUrls,
  weatherLightStyle,
} from './weatherLightStyle'

describe('weatherLightStyle production URL contract', () => {
  it('keeps built-in basemap resources Cloudflare-safe', () => {
    expect(PRIMARY_OPENFREEMAP_STYLE).toMatch(/^https:\/\//)
    expect(PRIMARY_OPENFREEMAP_STYLE).not.toMatch(/localhost|127\.0\.0\.1/)

    for (const url of collectStyleUrls(weatherLightStyle)) {
      expect(url).toMatch(/^(https:)?\/\//)
      expect(url).not.toMatch(/localhost|127\.0\.0\.1/)
    }

    for (const style of OPENFREEMAP_STYLE_FALLBACKS) {
      if (typeof style === 'string') {
        expect(style).toMatch(/^https:\/\//)
        expect(style).not.toMatch(/localhost|127\.0\.0\.1/)
      }
    }
  })

  it('absolutizes fetched OpenFreeMap style resources before MapLibre receives an object style', () => {
    const style = ensureAbsoluteStyleResourceUrls(
      {
        version: 8,
        sprite: './sprites/ofm',
        glyphs: '../fonts/{fontstack}/{range}.pbf',
        sources: {
          vector: {
            type: 'vector',
            url: './planet',
          },
          raster: {
            type: 'raster',
            tiles: ['./natural_earth/{z}/{x}/{y}.png'],
            tileSize: 256,
          },
        },
        layers: [],
      },
      'https://tiles.openfreemap.org/styles/bright',
    )

    expect(style.sprite).toBe('https://tiles.openfreemap.org/styles/sprites/ofm')
    expect(style.glyphs).toBe('https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf')
    expect((style.sources.vector as { url: string }).url).toBe('https://tiles.openfreemap.org/styles/planet')
    expect((style.sources.raster as { tiles: string[] }).tiles).toEqual([
      'https://tiles.openfreemap.org/styles/natural_earth/{z}/{x}/{y}.png',
    ])
  })
})

function collectStyleUrls(style: StyleSpecification): string[] {
  const urls: string[] = []
  const sprite = style.sprite
  if (typeof sprite === 'string') urls.push(sprite)
  if (Array.isArray(sprite)) urls.push(...(sprite as Array<{ url: string }>).map((spriteItem) => spriteItem.url))
  if (style.glyphs) urls.push(style.glyphs)

  for (const source of Object.values(style.sources)) {
    const record = source as { url?: string; tiles?: string[] }
    if (record.url) urls.push(record.url)
    if (record.tiles) urls.push(...record.tiles)
  }

  return urls
}
