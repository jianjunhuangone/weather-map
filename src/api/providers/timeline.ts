import type { ForecastModel, WeatherTimeline } from '../../types/weather'

export function createForecastTimeline(model: ForecastModel, frameCount = 40, start = new Date()): WeatherTimeline {
  const frames: string[] = []
  const startMs = roundDownToSynopticHour(start).getTime()

  for (let index = 0; index < frameCount; index += 1) {
    frames.push(new Date(startMs + index * 3 * 60 * 60 * 1000).toISOString())
  }

  return { model, frames }
}

function roundDownToSynopticHour(date: Date): Date {
  const rounded = new Date(date)
  const hour = rounded.getUTCHours()
  rounded.setUTCMinutes(0, 0, 0)
  rounded.setUTCHours(hour - (hour % 3))
  return rounded
}
