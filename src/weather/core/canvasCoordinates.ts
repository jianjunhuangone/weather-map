export interface CanvasScale {
  x: number
  y: number
}

export interface CssPoint {
  x: number
  y: number
}

export function getCanvasScale(canvas: HTMLCanvasElement): CanvasScale {
  const rect = canvas.getBoundingClientRect()
  return {
    x: rect.width > 0 ? canvas.width / rect.width : 1,
    y: rect.height > 0 ? canvas.height / rect.height : 1,
  }
}

export function canvasPixelToCssPoint(canvas: HTMLCanvasElement, x: number, y: number): CssPoint {
  const scale = getCanvasScale(canvas)
  return {
    x: x / scale.x,
    y: y / scale.y,
  }
}

export function cssDistanceToCanvasPixels(canvas: HTMLCanvasElement, distance: number): number {
  const scale = getCanvasScale(canvas)
  return distance * ((scale.x + scale.y) / 2)
}
