import type { PerformanceLevel } from '../../types/weather'

export const WIND_ANIMATION_FRAME_INTERVAL_MS = 16
export const SCALAR_ANIMATION_FRAME_INTERVAL_MS = 34

export interface RenderBudgetProfile {
  level: PerformanceLevel
  pixelRatioCap: number
  largeViewportPixelRatioCap: number
  windDensity: number
  windMinParticles: number
  windMaxParticles: number
  windFrameIntervalMs: number
  windMovingFrameIntervalMs: number
  windMovingParticleRatio: number
  windTrailRetention: number
  windMovingTrailRetention: number
  scalarDensity: number
  scalarMinParticles: number
  scalarMaxParticles: number
  scalarFrameIntervalMs: number
}

export interface WindParticleBudget {
  particleCount: number
  minParticleCount: number
  movingParticleCount: number
  frameIntervalMs: number
  movingFrameIntervalMs: number
  trailRetention: number
  movingTrailRetention: number
}

const RENDER_BUDGET_PROFILES: Record<PerformanceLevel, RenderBudgetProfile> = {
  auto: {
    level: 'auto',
    pixelRatioCap: 1.25,
    largeViewportPixelRatioCap: 1,
    windDensity: 2300,
    windMinParticles: 300,
    windMaxParticles: 460,
    windFrameIntervalMs: 33,
    windMovingFrameIntervalMs: 48,
    windMovingParticleRatio: 0,
    windTrailRetention: 0.86,
    windMovingTrailRetention: 0.92,
    scalarDensity: 2600,
    scalarMinParticles: 180,
    scalarMaxParticles: 760,
    scalarFrameIntervalMs: SCALAR_ANIMATION_FRAME_INTERVAL_MS,
  },
  low: {
    level: 'low',
    pixelRatioCap: 1,
    largeViewportPixelRatioCap: 1,
    windDensity: 4400,
    windMinParticles: 150,
    windMaxParticles: 260,
    windFrameIntervalMs: 40,
    windMovingFrameIntervalMs: 64,
    windMovingParticleRatio: 0,
    windTrailRetention: 0.88,
    windMovingTrailRetention: 0.94,
    scalarDensity: 4200,
    scalarMinParticles: 90,
    scalarMaxParticles: 420,
    scalarFrameIntervalMs: 48,
  },
  medium: {
    level: 'medium',
    pixelRatioCap: 1.1,
    largeViewportPixelRatioCap: 1,
    windDensity: 2800,
    windMinParticles: 260,
    windMaxParticles: 420,
    windFrameIntervalMs: 34,
    windMovingFrameIntervalMs: 50,
    windMovingParticleRatio: 0,
    windTrailRetention: 0.87,
    windMovingTrailRetention: 0.93,
    scalarDensity: 3200,
    scalarMinParticles: 140,
    scalarMaxParticles: 580,
    scalarFrameIntervalMs: 40,
  },
  high: {
    level: 'high',
    pixelRatioCap: 1.5,
    largeViewportPixelRatioCap: 1.25,
    windDensity: 1850,
    windMinParticles: 420,
    windMaxParticles: 780,
    windFrameIntervalMs: 24,
    windMovingFrameIntervalMs: 40,
    windMovingParticleRatio: 0.18,
    windTrailRetention: 0.84,
    windMovingTrailRetention: 0.9,
    scalarDensity: 2200,
    scalarMinParticles: 220,
    scalarMaxParticles: 980,
    scalarFrameIntervalMs: 30,
  },
  ultra: {
    level: 'ultra',
    pixelRatioCap: 1.75,
    largeViewportPixelRatioCap: 1.5,
    windDensity: 1250,
    windMinParticles: 620,
    windMaxParticles: 1280,
    windFrameIntervalMs: WIND_ANIMATION_FRAME_INTERVAL_MS,
    windMovingFrameIntervalMs: 34,
    windMovingParticleRatio: 0.24,
    windTrailRetention: 0.81,
    windMovingTrailRetention: 0.88,
    scalarDensity: 1600,
    scalarMinParticles: 320,
    scalarMaxParticles: 1400,
    scalarFrameIntervalMs: 24,
  },
}

export function renderBudgetProfile(level: PerformanceLevel = 'auto'): RenderBudgetProfile {
  return RENDER_BUDGET_PROFILES[level] ?? RENDER_BUDGET_PROFILES.auto
}

export function weatherRenderPixelRatio(
  devicePixelRatio: number,
  cssWidth: number,
  cssHeight: number,
  level: PerformanceLevel = 'auto',
): number {
  const safeRatio = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1
  const area = Math.max(1, cssWidth) * Math.max(1, cssHeight)
  const isMobileLike = Math.min(cssWidth, cssHeight) <= 520
  const profile = renderBudgetProfile(level)
  const cap = area >= 900_000 ? profile.largeViewportPixelRatioCap : isMobileLike ? 1 : profile.pixelRatioCap
  return Math.max(1, Math.min(safeRatio, cap))
}

export function windParticleTargetCount(
  cssWidth: number,
  cssHeight: number,
  pixelRatio: number,
  level: PerformanceLevel = 'auto',
): number {
  return windParticleBudget(cssWidth, cssHeight, pixelRatio, level).particleCount
}

export function windParticleBudget(
  cssWidth: number,
  cssHeight: number,
  pixelRatio: number,
  level: PerformanceLevel = 'auto',
): WindParticleBudget {
  const area = Math.max(1, cssWidth) * Math.max(1, cssHeight)
  const shortSide = Math.min(cssWidth, cssHeight)
  const isMobileLike = shortSide <= 520
  const profile = renderBudgetProfile(level)
  const density = isMobileLike ? profile.windDensity * 0.92 : area >= 900_000 ? profile.windDensity * 1.12 : profile.windDensity
  const ratioPenalty = pixelRatio > 1 ? 0.82 : 1
  const minParticleCount = isMobileLike ? Math.max(80, Math.floor(profile.windMinParticles * 0.55)) : profile.windMinParticles
  const maxParticleCount = isMobileLike ? Math.max(minParticleCount, Math.floor(profile.windMaxParticles * 0.56)) : profile.windMaxParticles
  const particleCount = clamp(Math.round((area / density) * ratioPenalty), minParticleCount, maxParticleCount)
  const movingParticleCount = Math.floor(particleCount * profile.windMovingParticleRatio)

  return {
    particleCount,
    minParticleCount,
    movingParticleCount,
    frameIntervalMs: isMobileLike ? Math.max(34, profile.windFrameIntervalMs) : profile.windFrameIntervalMs,
    movingFrameIntervalMs: isMobileLike ? Math.max(42, profile.windMovingFrameIntervalMs) : profile.windMovingFrameIntervalMs,
    trailRetention: isMobileLike ? Math.max(0.86, profile.windTrailRetention) : profile.windTrailRetention,
    movingTrailRetention: profile.windMovingTrailRetention,
  }
}

export function scalarParticleTargetCount(
  cssWidth: number,
  cssHeight: number,
  pixelRatio: number,
  level: PerformanceLevel = 'auto',
): number {
  const area = Math.max(1, cssWidth) * Math.max(1, cssHeight)
  const profile = renderBudgetProfile(level)
  const ratioPenalty = pixelRatio > 1.5 ? 0.82 : 1
  return clamp(Math.round((area / profile.scalarDensity) * ratioPenalty), profile.scalarMinParticles, profile.scalarMaxParticles)
}

export function scalarAnimationFrameIntervalMs(level: PerformanceLevel = 'auto'): number {
  return renderBudgetProfile(level).scalarFrameIntervalMs
}

export function windParticleBand(speed: number): 0 | 1 | 2 {
  if (speed < 4.5) return 0
  if (speed < 10.5) return 1
  return 2
}

export function windParticleSpeedScale(speed: number): number {
  return 0.62 + clamp(speed / 18, 0, 1) * 0.98
}

export function shouldRenderAnimationFrame(
  currentTime: number,
  lastRenderTime: number,
  minIntervalMs: number,
  dirty: boolean,
): boolean {
  return dirty || minIntervalMs <= 0 || currentTime - lastRenderTime >= minIntervalMs
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
