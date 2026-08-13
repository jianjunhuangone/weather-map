import { describe, expect, it } from 'vitest'
import { waveFieldFragmentShader, weatherFieldFragmentShader } from '../../shaders/weatherField'
import { WEATHER_RAMPS } from './colorRamps'

describe('weather color ramps', () => {
  it('assigns distinct Windy-like ramp ids to scalar layers', () => {
    expect(WEATHER_RAMPS.temperature.id).toBe(1)
    expect(WEATHER_RAMPS.rain.id).toBe(2)
    expect(WEATHER_RAMPS.clouds.id).toBe(3)
    expect(WEATHER_RAMPS.pressure.id).toBe(4)
    expect(WEATHER_RAMPS.waves.id).toBe(5)
  })

  it('keeps V3.1 legend tick semantics while allowing visual stretch uniforms', () => {
    expect([WEATHER_RAMPS.temperature.min, WEATHER_RAMPS.temperature.max]).toEqual([-40, 40])
    expect([WEATHER_RAMPS.rain.min, WEATHER_RAMPS.rain.max]).toEqual([0, 50])
    expect([WEATHER_RAMPS.clouds.min, WEATHER_RAMPS.clouds.max]).toEqual([0, 100])
    expect([WEATHER_RAMPS.pressure.min, WEATHER_RAMPS.pressure.max]).toEqual([960, 1040])
    expect([WEATHER_RAMPS.waves.min, WEATHER_RAMPS.waves.max]).toEqual([0, 12])
  })

  it('keeps scalar color fields visible while leaving clouds more translucent', () => {
    expect(WEATHER_RAMPS.temperature.fieldAlpha).toBeGreaterThanOrEqual(0.8)
    expect(WEATHER_RAMPS.rain.fieldAlpha).toBeGreaterThanOrEqual(0.9)
    expect(WEATHER_RAMPS.pressure.fieldAlpha).toBeGreaterThanOrEqual(0.8)
    expect(WEATHER_RAMPS.clouds.fieldAlpha).toBeLessThan(WEATHER_RAMPS.rain.fieldAlpha)
    expect(WEATHER_RAMPS.waves.fieldAlpha).toBeGreaterThanOrEqual(0.8)
  })

  it('defines local contrast controls for zoomed scalar fields', () => {
    expect(WEATHER_RAMPS.temperature.visualMinSpan).toBeGreaterThanOrEqual(12)
    expect(WEATHER_RAMPS.temperature.localContrast).toBe(1)
    expect(WEATHER_RAMPS.rain.localContrast).toBeGreaterThan(0.85)
    expect(WEATHER_RAMPS.rain.colorCurve).toBeLessThan(0.8)
    expect(WEATHER_RAMPS.clouds.visualMinSpan).toBeGreaterThanOrEqual(36)
    expect(WEATHER_RAMPS.waves.visualMinSpan).toBeGreaterThanOrEqual(1.6)
    expect(WEATHER_RAMPS.waves.localContrast).toBeGreaterThanOrEqual(0.95)
    expect(WEATHER_RAMPS.waves.colorCurve).toBeLessThan(0.7)
  })

  it('uses layer alpha in the shader instead of a fixed faint scalar multiplier', () => {
    expect(weatherFieldFragmentShader).toContain('uniform float uLayerAlpha')
    expect(weatherFieldFragmentShader).toContain('color.a * uOpacity * uLayerAlpha')
    expect(weatherFieldFragmentShader).not.toContain('uOpacity * 0.38')
  })

  it('uses local visual ranges and continuous deterministic texture masks for Windy-like scalar contrast', () => {
    expect(weatherFieldFragmentShader).toContain('uniform float uVisualMin')
    expect(weatherFieldFragmentShader).toContain('visualTone')
    expect(weatherFieldFragmentShader).toContain('rainBandMask')
    expect(weatherFieldFragmentShader).toContain('smoothedNormalized')
    expect(weatherFieldFragmentShader).toContain('decodeGridValue(sampleColor)')
    expect(weatherFieldFragmentShader).toContain('float band')
    expect(weatherFieldFragmentShader).toContain('float cells')
    expect(weatherFieldFragmentShader).toContain('filament')
    expect(weatherFieldFragmentShader).toContain('cloudMask')
    expect(weatherFieldFragmentShader).toContain('wisps')
    expect(weatherFieldFragmentShader).not.toContain('vec2 scaled = vUv * vec2(250.0, 142.0)')
    expect(weatherFieldFragmentShader).not.toContain('roundedDrop')
  })

  it('uses website_test03-style high contrast temperature and diverging pressure colors', () => {
    expect(weatherFieldFragmentShader).toContain('blendRamp7(contrastT')
    expect(weatherFieldFragmentShader).toContain('vec3(0.00, 0.00, 0.48)')
    expect(weatherFieldFragmentShader).toContain('vec3(0.50, 0.96, 0.50)')
    expect(weatherFieldFragmentShader).toContain('vec3(0.98, 0.02, 0.00)')
    expect(weatherFieldFragmentShader).toContain('pressureTone')
    expect(weatherFieldFragmentShader).toContain('vec3(0.00, 0.16, 0.92)')
    expect(weatherFieldFragmentShader).toContain('vec3(0.18, 0.78, 0.26)')
    expect(weatherFieldFragmentShader).toContain('vec3(0.94, 0.04, 0.02)')
  })

  it('exports a dedicated wave-height shader branch with visible low-wave alpha', () => {
    expect(waveFieldFragmentShader).toContain('uRampId > 4.5')
    expect(waveFieldFragmentShader).toContain('float swell')
    expect(waveFieldFragmentShader).toContain('float chop')
    expect(waveFieldFragmentShader).toContain('float crest')
    expect(waveFieldFragmentShader).toContain('nearestAlpha(sampleUv) < 0.5')
    expect(waveFieldFragmentShader).toContain('uniform vec2 uTextureSize')
    expect(waveFieldFragmentShader).toContain('lowFade * (0.58 + 0.40')
    expect(waveFieldFragmentShader).toContain('vec3(0.00, 0.34, 0.48)')
    expect(waveFieldFragmentShader).toContain('vec3(0.98, 0.98, 0.92)')
  })
})
