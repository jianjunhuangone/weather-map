import { describe, expect, it } from 'vitest'
import {
  SCALAR_ANIMATION_FRAME_INTERVAL_MS,
  WIND_ANIMATION_FRAME_INTERVAL_MS,
  renderBudgetProfile,
  scalarAnimationFrameIntervalMs,
  scalarParticleTargetCount,
  shouldRenderAnimationFrame,
  weatherRenderPixelRatio,
  windParticleBudget,
  windParticleBand,
  windParticleSpeedScale,
  windParticleTargetCount,
} from './renderBudget'

describe('weather render budget', () => {
  it('caps overlay DPR on large viewports to reduce redraw cost', () => {
    expect(weatherRenderPixelRatio(2, 1365, 768)).toBe(1)
    expect(weatherRenderPixelRatio(2, 390, 844)).toBe(1)
    expect(weatherRenderPixelRatio(0, 1365, 768)).toBe(1)
  })

  it('maps explicit desktop performance levels to deterministic quality budgets', () => {
    const levels = ['low', 'medium', 'high', 'ultra'] as const
    const pixelRatios = levels.map((level) => weatherRenderPixelRatio(2, 1365, 768, level))
    const windCounts = levels.map((level) => windParticleTargetCount(1365, 768, pixelRatios[levels.indexOf(level)], level))
    const scalarCounts = levels.map((level) => scalarParticleTargetCount(1365, 768, pixelRatios[levels.indexOf(level)], level))
    const frameIntervals = levels.map((level) => renderBudgetProfile(level).windFrameIntervalMs)

    expect(pixelRatios).toEqual([1, 1, 1.25, 1.5])
    expect(windCounts[0]).toBeLessThan(windCounts[1])
    expect(windCounts[1]).toBeLessThan(windCounts[2])
    expect(windCounts[2]).toBeLessThan(windCounts[3])
    expect(scalarCounts[0]).toBeLessThan(scalarCounts[1])
    expect(scalarCounts[1]).toBeLessThan(scalarCounts[2])
    expect(scalarCounts[2]).toBeLessThan(scalarCounts[3])
    expect(frameIntervals).toEqual([40, 34, 24, 16])
  })

  it('keeps drag budgets cheap on low and richer on high quality desktop levels', () => {
    const low = windParticleBudget(1365, 768, 1, 'low')
    const high = windParticleBudget(1365, 768, 1.25, 'high')
    const ultra = windParticleBudget(1365, 768, 1.5, 'ultra')

    expect(low.movingParticleCount).toBe(0)
    expect(high.movingParticleCount).toBeGreaterThan(0)
    expect(ultra.movingParticleCount).toBeGreaterThan(high.movingParticleCount)
    expect(low.movingFrameIntervalMs).toBeGreaterThan(high.movingFrameIntervalMs)
    expect(high.movingFrameIntervalMs).toBeGreaterThanOrEqual(34)
  })

  it('uses CSS area rather than backing-store area for wind particle density', () => {
    expect(windParticleTargetCount(1365, 768, 1)).toBeGreaterThanOrEqual(380)
    expect(windParticleTargetCount(1365, 768, 2)).toBe(windParticleTargetCount(1365, 768, 1.2))
    expect(windParticleTargetCount(390, 844, 1)).toBeLessThanOrEqual(180)
  })

  it('selects a low-cost wind budget for mobile and high-DPR overlays', () => {
    const mobile = windParticleBudget(390, 844, 1)
    const desktop = windParticleBudget(1365, 768, 1)

    expect(mobile.particleCount).toBeGreaterThanOrEqual(mobile.minParticleCount)
    expect(mobile.particleCount).toBeLessThan(desktop.particleCount)
    expect(desktop.frameIntervalMs).toBeGreaterThanOrEqual(33)
    expect(mobile.frameIntervalMs).toBeGreaterThanOrEqual(33)
    expect(mobile.movingParticleCount).toBe(0)
    expect(desktop.movingParticleCount).toBe(0)
    expect(mobile.movingTrailRetention).toBeGreaterThan(mobile.trailRetention)
  })

  it('keeps scalar particles within their independent visual budget while wind stays low-cost', () => {
    expect(scalarParticleTargetCount(1920, 1080, 1.35)).toBeLessThanOrEqual(760)
    expect(windParticleTargetCount(1920, 1080, 1)).toBeLessThanOrEqual(460)
    expect(scalarParticleTargetCount(390, 844, 2)).toBeGreaterThanOrEqual(180)
  })

  it('maps wind speed to distinct particle bands and movement scales', () => {
    expect(windParticleBand(2)).toBe(0)
    expect(windParticleBand(7)).toBe(1)
    expect(windParticleBand(14)).toBe(2)
    expect(windParticleSpeedScale(14)).toBeGreaterThan(windParticleSpeedScale(3))
  })

  it('renders dirty animation frames immediately while throttling unchanged scalar frames', () => {
    expect(WIND_ANIMATION_FRAME_INTERVAL_MS).toBeLessThan(SCALAR_ANIMATION_FRAME_INTERVAL_MS)
    expect(shouldRenderAnimationFrame(18, 0, WIND_ANIMATION_FRAME_INTERVAL_MS, false)).toBe(true)
    expect(shouldRenderAnimationFrame(18, 0, SCALAR_ANIMATION_FRAME_INTERVAL_MS, false)).toBe(false)
    expect(shouldRenderAnimationFrame(18, 0, SCALAR_ANIMATION_FRAME_INTERVAL_MS, true)).toBe(true)
    expect(scalarAnimationFrameIntervalMs('ultra')).toBeLessThan(scalarAnimationFrameIntervalMs('low'))
  })
})
