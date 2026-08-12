import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const scalarFieldLayerSource = readFileSync(
  fileURLToPath(new URL('./ScalarFieldLayer.ts', import.meta.url)),
  'utf8',
)

describe('ScalarFieldLayer waves rendering contract', () => {
  it('draws wave_height as explicit ripple particles without claiming a true direction field', () => {
    expect(scalarFieldLayerSource).toContain("particle.kind === 'wave-ripple'")
    expect(scalarFieldLayerSource).toContain('waveFieldFragmentShader()')
    expect(scalarFieldLayerSource).toContain('uRampId > 4.5')
    expect(scalarFieldLayerSource).toContain('lowFade')
    expect(scalarFieldLayerSource).toContain('quadraticCurveTo')
    expect(scalarFieldLayerSource).toContain('235, 252, 255')
    expect(scalarFieldLayerSource).not.toContain('waveDirection')
    expect(scalarFieldLayerSource).not.toContain('swellDirection')
  })
})

describe('ScalarFieldLayer rain glyph rendering contract', () => {
  it('draws rain-streak particles as sparse fine rain lines from scalar rain particles', () => {
    expect(scalarFieldLayerSource).toContain("particle.kind === 'rain-streak'")
    expect(scalarFieldLayerSource).toContain('lineTo')
    expect(scalarFieldLayerSource).toContain('36, 156, 232')
    expect(scalarFieldLayerSource).toContain('intensity > 0.62')
    expect(scalarFieldLayerSource).toContain('210, 246, 255')
    expect(scalarFieldLayerSource).not.toContain('x, y - drop')
    expect(scalarFieldLayerSource).not.toContain('38, 177, 255')
    expect(scalarFieldLayerSource).not.toContain('Math.random')
  })
})
