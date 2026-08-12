import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const windLayerSource = readFileSync(
  fileURLToPath(new URL('./WindLayer.ts', import.meta.url)),
  'utf8',
)

describe('WindLayer particle visibility contract', () => {
  it('keeps wind particles grid-sampled while using clearer strokes for bright maps', () => {
    expect(windLayerSource).toContain('this.sampleWindAtPixel(particle.x, particle.y)')
    expect(windLayerSource).toContain('sampled.u * stepScale * speedScale')
    expect(windLayerSource).toContain('sampled.v * stepScale * speedScale')
    expect(windLayerSource).toContain('width: 2.35')
    expect(windLayerSource).toContain('rgba(0, 0, 0')
    expect(windLayerSource).toContain('18, 22, 26')
    expect(windLayerSource).toContain('particle.age = 70')
    expect(windLayerSource).not.toContain('245, 252, 255')
    expect(windLayerSource).not.toContain('Math.random')
  })
})
