import type {
  PointWeatherDailyForecast,
  PointWeatherForecastDay,
  PointWeatherHourlyTrend,
  WeatherDataSource,
} from '../types/weather'
import { FALLBACK_WEATHER_LABEL } from './weatherLabels'

interface FallbackForecastOptions {
  start?: string
  baseTemperature: number
  weatherLabel?: string
  dataSource?: WeatherDataSource
  isSynthetic?: boolean
  timezone?: string
  timezoneAbbreviation?: string
  utcOffsetSeconds?: number
}

const TREND_HOURS: Record<PointWeatherHourlyTrend['period'], string> = {
  morning: '08:00:00',
  noon: '12:00:00',
  evening: '20:00:00',
}

export function createFallbackDailyForecast(options: FallbackForecastOptions): PointWeatherDailyForecast[] {
  const start = startOfUtcDay(options.start)
  const label = options.weatherLabel ?? FALLBACK_WEATHER_LABEL
  const dataSource = options.dataSource ?? 'synthetic'
  const isSynthetic = options.isSynthetic ?? true
  const timezone = options.timezone ?? 'estimated-from-longitude'
  const timezoneAbbreviation = options.timezoneAbbreviation ?? 'estimated'
  const utcOffsetSeconds = options.utcOffsetSeconds ?? 0

  return Array.from({ length: 7 }, (_value, index) => {
    const date = addDays(start, index)
    const wave = Math.sin((index / 6) * Math.PI * 2)
    const temperatureMax = round(options.baseTemperature + 2.8 + wave * 1.6)
    const temperatureMin = round(options.baseTemperature - 3.4 + wave * 1.2)
    const precipitationAmount = index % 3 === 1 ? round(0.8 + index * 0.12) : 0
    const precipitationProbability = precipitationAmount > 0 ? 55 : 25

    return {
      date: toDateOnly(date),
      weatherLabel: label,
      temperatureMax,
      temperatureMin,
      precipitationProbability,
      precipitationAmount,
      rainAmount: precipitationAmount,
      hasRain: precipitationAmount > 0.1 || precipitationProbability >= 50,
      timezone,
      timezoneAbbreviation,
      utcOffsetSeconds,
      dataSource,
      isSynthetic,
    }
  })
}

export function createFallbackHourlyTrend(dailyForecast: PointWeatherDailyForecast[]): PointWeatherHourlyTrend[] {
  return dailyForecast.flatMap((day) => {
    const range = day.temperatureMax - day.temperatureMin
    return (Object.entries(TREND_HOURS) as Array<[PointWeatherHourlyTrend['period'], string]>).map(([period, time]) => {
      const t = period === 'morning' ? 0.35 : period === 'noon' ? 0.9 : 0.55
      const precipitationAmount = day.hasRain ? round((day.precipitationAmount ?? day.rainAmount ?? 0.6) / 3) : 0
      return {
        time: `${day.date}T${time}${formatOffset(day.utcOffsetSeconds ?? 0)}`,
        period,
        temperature: round(day.temperatureMin + range * t),
        precipitationProbability: day.precipitationProbability,
        precipitationAmount,
        rainAmount: precipitationAmount,
        weatherCode: day.weatherCode,
        weatherLabel: day.weatherLabel,
        timezone: day.timezone,
        timezoneAbbreviation: day.timezoneAbbreviation,
        utcOffsetSeconds: day.utcOffsetSeconds,
        dataSource: day.dataSource,
        isSynthetic: day.isSynthetic,
      }
    })
  })
}

export function createForecastDayAliases(dailyForecast: PointWeatherDailyForecast[]): PointWeatherForecastDay[] {
  return dailyForecast.map((day) => ({
    ...day,
    forecastDate: day.date,
    day: day.date,
    precipitation: day.precipitationAmount,
    rain: day.rainAmount,
  }))
}

export function estimateUtcOffsetSecondsFromLongitude(lon: number): number {
  const hours = Math.max(-12, Math.min(14, Math.round(lon / 15)))
  return hours * 3600
}

function startOfUtcDay(value: string | undefined): Date {
  const dateOnly = value?.match(/^(\d{4})-(\d{2})-(\d{2})/)?.slice(1).map(Number)
  if (dateOnly?.length === 3) return new Date(Date.UTC(dateOnly[0], dateOnly[1] - 1, dateOnly[2]))

  const parsed = value ? Date.parse(value) : Date.now()
  const date = Number.isFinite(parsed) ? new Date(parsed) : new Date()
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date)
  next.setUTCDate(next.getUTCDate() + days)
  return next
}

function toDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function formatOffset(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds === 0) return 'Z'
  const sign = seconds >= 0 ? '+' : '-'
  const absolute = Math.abs(seconds)
  const hours = Math.floor(absolute / 3600)
  const minutes = Math.floor((absolute % 3600) / 60)
  return `${sign}${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}

function round(value: number): number {
  return Math.round(value * 10) / 10
}
