import type { WeatherRequest } from '../types/weather'

export function createDataKey(request: WeatherRequest): string {
  return [
    request.regionKey,
    request.model,
    request.variable,
    request.level,
    compactForecastTime(request.forecastTime),
  ].join(':')
}

export function compactForecastTime(value: string): string {
  return value.replace(/[-:]/g, '').replace('.000', '').replace('Z', '')
}

export function dataKeyToPath(key: string): string {
  const [regionKey, model, variable, level, forecastTime] = key.split(':')
  return `${regionKey}/${model}/${variable}/${level}/${forecastTime}.json`
}

