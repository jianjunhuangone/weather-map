import { describe, expect, it } from 'vitest'
import { applyWeatherCanvasSize, computeWeatherCanvasSize } from './canvasSizing'

describe('weather canvas sizing', () => {
  it('sizes 1920x1080 canvases from the map container instead of leaving browser defaults', () => {
    const size = computeWeatherCanvasSize(1920, 1080, 1)
    const canvas = { width: 300, height: 150 } as HTMLCanvasElement

    expect(canvas.width).toBe(300)
    expect(canvas.height).toBe(150)

    applyWeatherCanvasSize(canvas, size)

    expect(size).toEqual({
      width: 1920,
      height: 1080,
      pixelRatio: 1,
      backingWidth: 1920,
      backingHeight: 1080,
    })
    expect(canvas.width).toBe(1920)
    expect(canvas.height).toBe(1080)
  })

  it('applies the overlay DPR budget when high-DPR screens are large', () => {
    const size = computeWeatherCanvasSize(1920, 1080, 2)

    expect(size.pixelRatio).toBe(1)
    expect(size.backingWidth).toBe(1920)
    expect(size.backingHeight).toBe(1080)
  })

  it('applies explicit desktop performance DPR caps', () => {
    const low = computeWeatherCanvasSize(1365, 768, 2, 'low')
    const high = computeWeatherCanvasSize(1365, 768, 2, 'high')
    const ultra = computeWeatherCanvasSize(1365, 768, 2, 'ultra')

    expect(low.pixelRatio).toBe(1)
    expect(high.pixelRatio).toBe(1.25)
    expect(ultra.pixelRatio).toBe(1.5)
    expect(ultra.backingWidth).toBe(2047)
    expect(ultra.backingHeight).toBe(1152)
  })
})
