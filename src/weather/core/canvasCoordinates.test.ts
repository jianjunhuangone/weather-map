import { describe, expect, it } from 'vitest'
import { canvasPixelToCssPoint, cssDistanceToCanvasPixels, getCanvasScale } from './canvasCoordinates'

function createCanvas(width: number, height: number, cssWidth: number, cssHeight: number): HTMLCanvasElement {
  return {
    width,
    height,
    getBoundingClientRect: () =>
      ({
        width: cssWidth,
        height: cssHeight,
      }) as DOMRect,
  } as HTMLCanvasElement
}

describe('canvas coordinate helpers', () => {
  it('converts backing-store pixels to MapLibre CSS pixels', () => {
    const canvas = createCanvas(1600, 900, 800, 450)

    expect(getCanvasScale(canvas)).toEqual({ x: 2, y: 2 })
    expect(canvasPixelToCssPoint(canvas, 400, 120)).toEqual({ x: 200, y: 60 })
  })

  it('scales CSS motion distances into particle canvas pixels', () => {
    const canvas = createCanvas(2400, 900, 800, 450)

    expect(cssDistanceToCanvasPixels(canvas, 2)).toBe(5)
  })

  it('falls back to scale 1 when CSS size is not measurable yet', () => {
    const canvas = createCanvas(1, 1, 0, 0)

    expect(getCanvasScale(canvas)).toEqual({ x: 1, y: 1 })
    expect(canvasPixelToCssPoint(canvas, 12, 8)).toEqual({ x: 12, y: 8 })
  })
})
