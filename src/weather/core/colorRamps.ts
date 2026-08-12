import type { ExtendedGridWeatherVariable } from '../../types/weather'

export interface WeatherRamp {
  id: number
  min: number
  max: number
  unit: string
  fieldAlpha: number
  visualMinSpan: number
  localContrast: number
  colorCurve: number
}

export const WEATHER_RAMPS: Record<ExtendedGridWeatherVariable, WeatherRamp> = {
  wind: { id: 0, min: 0, max: 32, unit: 'm/s', fieldAlpha: 0.52, visualMinSpan: 32, localContrast: 0, colorCurve: 1 },
  temperature: { id: 1, min: -40, max: 40, unit: 'C', fieldAlpha: 0.96, visualMinSpan: 12, localContrast: 1, colorCurve: 0.72 },
  rain: { id: 2, min: 0, max: 50, unit: 'mm/h', fieldAlpha: 0.98, visualMinSpan: 3.2, localContrast: 0.96, colorCurve: 0.46 },
  clouds: { id: 3, min: 0, max: 100, unit: '%', fieldAlpha: 0.68, visualMinSpan: 40, localContrast: 0.82, colorCurve: 1.02 },
  pressure: { id: 4, min: 960, max: 1040, unit: 'hPa', fieldAlpha: 0.84, visualMinSpan: 14, localContrast: 0.92, colorCurve: 0.88 },
  waves: { id: 5, min: 0, max: 12, unit: 'm', fieldAlpha: 0.86, visualMinSpan: 2.4, localContrast: 0.88, colorCurve: 0.72 },
}
