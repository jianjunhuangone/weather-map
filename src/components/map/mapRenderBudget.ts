export interface MapLibrePixelRatioBudget {
  mapIdle: number
  labelIdle: number
}

export function mapLibrePixelRatioBudget(
  cssWidth: number,
  cssHeight: number,
  devicePixelRatio: number,
): MapLibrePixelRatioBudget {
  const width = Math.max(1, cssWidth)
  const height = Math.max(1, cssHeight)
  const area = width * height
  const shortSide = Math.min(width, height)
  const safeRatio = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1

  if (shortSide <= 520) {
    const mobileRatio = Math.min(safeRatio, 2)
    return {
      mapIdle: mobileRatio,
      labelIdle: mobileRatio,
    }
  }

  return {
    mapIdle: area >= 900_000 ? 1 : Math.min(safeRatio, 1.15),
    labelIdle: area >= 900_000 ? 1 : Math.min(safeRatio, 1.15),
  }
}
