import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const scalarFieldLayerSource = readFileSync(
  fileURLToPath(new URL('./ScalarFieldLayer.ts', import.meta.url)),
  'utf8',
)
const weatherFieldShaderSource = readFileSync(
  fileURLToPath(new URL('../../shaders/weatherField.ts', import.meta.url)),
  'utf8',
)

describe('ScalarFieldLayer waves rendering contract', () => {
  it('draws wave_height as explicit ripple particles without claiming a true direction field', () => {
    expect(scalarFieldLayerSource).toContain("particle.kind === 'wave-ripple'")
    expect(scalarFieldLayerSource).toContain('fragmentShader: this.scalarVariable === \'waves\' ? waveFieldFragmentShader : weatherFieldFragmentShader')
    expect(weatherFieldShaderSource).toContain('export const waveFieldFragmentShader')
    expect(weatherFieldShaderSource).toContain('uRampId > 4.5')
    expect(weatherFieldShaderSource).toContain('nearestAlpha(sampleUv) < 0.5')
    expect(scalarFieldLayerSource).toContain('uTextureSize.value.set(this.texture.image.width, this.texture.image.height)')
    expect(weatherFieldShaderSource).toContain('lowFade * (0.58 + 0.40')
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

describe('ScalarFieldLayer cloud particle rendering contract', () => {
  it('draws cloud-drift particles as light cloud glyph strokes instead of repeated oval blobs', () => {
    const cloudBranch = scalarFieldLayerSource.slice(
      scalarFieldLayerSource.indexOf("particle.kind === 'cloud-drift'"),
      scalarFieldLayerSource.indexOf("particle.kind === 'pressure-pulse'"),
    )

    expect(cloudBranch).toContain('bezierCurveTo')
    expect(cloudBranch).toContain('76, 88, 98')
    expect(cloudBranch).not.toContain('ctx.ellipse')
    expect(cloudBranch).not.toContain('ctx.fill()')
  })
})
