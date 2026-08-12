<script setup lang="ts">
import { computed } from 'vue'
import { Cloud, CloudRain, Gauge, MapPin, Navigation, ShieldAlert, Sun, Sunrise, Sunset, Thermometer, Wind, X } from '@lucide/vue'
import type {
  PointWeather,
  PointWeatherDailyForecast,
  PointWeatherForecastDay,
  PointWeatherHourlyTrend,
  WeatherDataSource,
} from '../../types/weather'

const props = defineProps<{
  point: PointWeather
}>()

const emit = defineEmits<{
  close: []
}>()

type ForecastDay = PointWeatherDailyForecast | PointWeatherForecastDay

const timeLabel = computed(() => {
  const source = props.point.forecastAt ?? props.point.observedAt
  const date = new Date(source)
  if (Number.isNaN(date.getTime())) return '最新'

  return new Intl.DateTimeFormat('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
})

const coordinates = computed(() => `${props.point.lat.toFixed(2)}, ${props.point.lon.toFixed(2)}`)

const conditionText = computed(() => localizedWeatherLabel(props.point.weatherLabel))

const highTemperature = computed(() => validNumber(props.point.temperatureMax))

const lowTemperature = computed(() => validNumber(props.point.temperatureMin))
const apparentTemperature = computed(() => validNumber(props.point.apparentTemperature))
const precipitationProbability = computed(() => validNumber(props.point.precipitationProbability))
const uvIndex = computed(() => validNumber(props.point.uvIndex))

const temperatureRange = computed(() => {
  const high = highTemperature.value
  const low = lowTemperature.value
  if (high === undefined && low === undefined) return ''
  if (high !== undefined && low !== undefined) return `最高 ${formatTemperature(high)} / 最低 ${formatTemperature(low)}`
  if (high !== undefined) return `最高 ${formatTemperature(high)}`
  return `最低 ${formatTemperature(low as number)}`
})

const primaryMetrics = computed(() => [
  {
    label: '风',
    value: `${props.point.windSpeed.toFixed(1)} m/s ${windDirectionLabel(props.point.windDirection)}`,
    icon: Wind,
  },
  ...(precipitationProbability.value === undefined
    ? []
    : [{ label: '降水概率', value: `${Math.round(precipitationProbability.value)}%`, icon: CloudRain }]),
  { label: '预报降雨', value: `${props.point.rain.toFixed(1)} mm/h`, icon: CloudRain },
  { label: '湿度', value: `${Math.round(props.point.humidity)}%`, icon: Navigation },
  ...(uvIndex.value === undefined
    ? []
    : [{ label: 'UV', value: uvIndex.value.toFixed(1), icon: Sun }]),
  ...(props.point.sunrise
    ? [{ label: '日出', value: formatClock(props.point.sunrise), icon: Sunrise }]
    : []),
  ...(props.point.sunset
    ? [{ label: '日落', value: formatClock(props.point.sunset), icon: Sunset }]
    : []),
  { label: '气压', value: `${Math.round(props.point.pressure)} hPa`, icon: Gauge },
])

const dataSourceLabel = computed(() => sourceLabel(props.point.dataSource, props.point.isSynthetic))

const forecastDays = computed<ForecastDay[]>(() => (props.point.forecastDays ?? props.point.dailyForecast ?? []).slice(0, 7))
const forecastSourceLabel = computed(() => {
  const firstDay = forecastDays.value.find((day) => day.dataSource || day.isSynthetic)
  return sourceLabel(firstDay?.dataSource ?? props.point.dataSource, firstDay?.isSynthetic ?? props.point.isSynthetic) || '预报数据'
})
const forecastMetaLabel = computed(() => `本地日期 · ${forecastSourceLabel.value}`)
const hourlyTrend = computed(() => props.point.hourlyTrend?.slice(0, 12) ?? [])
const hourlySourceLabel = computed(() => {
  const firstSample = hourlyTrend.value.find((sample) => sample.dataSource || sample.isSynthetic)
  return sourceLabel(firstSample?.dataSource ?? props.point.dataSource, firstSample?.isSynthetic ?? props.point.isSynthetic) || '预报数据'
})
const hourlyMetaLabel = computed(() => `本地小时 · ${hourlySourceLabel.value}`)

const temperatureExtent = computed(() => {
  const temperatures = forecastDays.value.flatMap((day) => [
    validNumber(day.temperatureMin),
    validNumber(day.temperatureMax),
  ]).filter((value): value is number => value !== undefined)

  if (!temperatures.length) return { min: 0, max: 1 }

  const min = Math.min(...temperatures)
  const max = Math.max(...temperatures)
  return min === max ? { min: min - 1, max: max + 1 } : { min, max }
})

function dayDateLabel(day: ForecastDay): string {
  const source = readForecastDate(day)
  if (!source) return '日期待定'

  const date = new Date(source)
  if (Number.isNaN(date.getTime())) return source

  return new Intl.DateTimeFormat('zh-CN', {
    weekday: 'short',
    month: 'numeric',
    day: 'numeric',
  }).format(date)
}

function dayConditionLabel(day: { weatherLabel?: string; weatherCode?: number }): string {
  return localizedWeatherLabel(day.weatherLabel) || weatherCodeLabel(day.weatherCode)
}

function weatherCodeLabel(code: number | undefined): string {
  if (code === undefined) return '天气待定'
  if (code === 0) return '晴'
  if ([1, 2, 3].includes(code)) return '多云'
  if ([45, 48].includes(code)) return '雾'
  if ([51, 53, 55, 56, 57].includes(code)) return '毛毛雨'
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return '有雨'
  if ([71, 73, 75, 77, 85, 86].includes(code)) return '有雪'
  if ([95, 96, 99].includes(code)) return '雷雨'
  return '天气待定'
}

function dayRainLabel(day: ForecastDay): string {
  const rainAmount = validNumber(readRainAmount(day) ?? day.precipitationAmount)
  const probability = validNumber(day.precipitationProbability)

  if (rainAmount !== undefined && rainAmount > 0) return `降雨 ${formatRainAmount(rainAmount)}`
  if (probability !== undefined && probability > 0) return `降水 ${Math.round(probability)}%`
  if (rainAmount === 0 || probability === 0) return '无雨'
  return '降水待定'
}

function dayRainClass(day: ForecastDay): string {
  const rainAmount = validNumber(readRainAmount(day) ?? day.precipitationAmount)
  const probability = validNumber(day.precipitationProbability)
  return (rainAmount !== undefined && rainAmount > 0) || (probability !== undefined && probability >= 35)
    ? 'wet'
    : 'dry'
}

function dayTemperatureLabel(day: ForecastDay): string {
  const high = validNumber(day.temperatureMax)
  const low = validNumber(day.temperatureMin)

  if (high !== undefined && low !== undefined) return `${formatTemperature(high)} / ${formatTemperature(low)}`
  if (high !== undefined) return `最高 ${formatTemperature(high)}`
  if (low !== undefined) return `最低 ${formatTemperature(low)}`
  return '温度待定'
}

function dayTemperatureStyle(day: ForecastDay): Record<string, string> {
  const high = validNumber(day.temperatureMax)
  const low = validNumber(day.temperatureMin)
  if (high === undefined || low === undefined) return { left: '8%', right: '8%', opacity: '0.28' }

  const { min, max } = temperatureExtent.value
  const span = max - min
  const left = clampPercent(((low - min) / span) * 100)
  const right = 100 - clampPercent(((high - min) / span) * 100)

  return {
    left: `${left}%`,
    right: `${right}%`,
  }
}

function hourlyTimeLabel(sample: PointWeatherHourlyTrend): string {
  const date = new Date(sample.time)
  if (Number.isNaN(date.getTime())) return periodLabel(sample.period)

  return new Intl.DateTimeFormat('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
  }).format(date)
}

function periodLabel(period: PointWeatherHourlyTrend['period']): string {
  if (period === 'morning') return '早'
  if (period === 'noon') return '午'
  return '晚'
}

function hourlyRainLabel(sample: PointWeatherHourlyTrend): string {
  const rainAmount = validNumber(sample.rainAmount ?? sample.precipitationAmount)
  const probability = validNumber(sample.precipitationProbability)

  if (rainAmount !== undefined && rainAmount > 0) return formatRainAmount(rainAmount)
  if (probability !== undefined && probability > 0) return `${Math.round(probability)}%`
  if (rainAmount === 0 || probability === 0) return '无雨'
  return '待定'
}

function hourlyRainClass(sample: PointWeatherHourlyTrend): string {
  const rainAmount = validNumber(sample.rainAmount ?? sample.precipitationAmount)
  const probability = validNumber(sample.precipitationProbability)
  return (rainAmount !== undefined && rainAmount > 0) || (probability !== undefined && probability >= 35)
    ? 'wet'
    : 'dry'
}

function formatRainAmount(value: number): string {
  return `${Number.isInteger(value) ? value.toFixed(0) : value.toFixed(1)} mm`
}

function readForecastDate(day: ForecastDay): string | undefined {
  return day.date ?? readOptionalString(day, 'forecastDate') ?? readOptionalString(day, 'day')
}

function readRainAmount(day: ForecastDay): number | undefined {
  return readOptionalNumber(day, 'rainAmount') ?? readOptionalNumber(day, 'precipitation') ?? readOptionalNumber(day, 'rain')
}

function readOptionalString(source: object, key: string): string | undefined {
  const value = (source as Record<string, unknown>)[key]
  return typeof value === 'string' ? value : undefined
}

function readOptionalNumber(source: object, key: string): number | undefined {
  const value = (source as Record<string, unknown>)[key]
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function clampPercent(value: number): number {
  return Math.min(Math.max(value, 0), 100)
}

function validNumber(value: number | undefined): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function formatTemperature(value: number): string {
  return `${Math.round(value)}°C`
}

function formatClock(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function windDirectionLabel(value: string): string {
  const labels: Record<string, string> = {
    N: '北风',
    NE: '东北风',
    E: '东风',
    SE: '东南风',
    S: '南风',
    SW: '西南风',
    W: '西风',
    NW: '西北风',
  }

  return labels[value] ?? value
}

function sourceLabel(dataSource: WeatherDataSource | undefined, isSynthetic: boolean | undefined): string {
  if (isSynthetic || dataSource === 'synthetic') return '估算数据'
  if (dataSource === 'static-fallback') return '备用数据'
  if (dataSource === 'runtime-cache') return '缓存数据'
  if (dataSource === 'forecast-api') return '真实预报'
  return ''
}

function localizedWeatherLabel(value: string | undefined): string {
  const label = value?.trim()
  if (!label) return ''
  if (/[\u3400-\u9fff]/.test(label)) return label

  const normalized = label
    .toLowerCase()
    .replace(/[._-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  const labels: Record<string, string> = {
    clear: '晴',
    sunny: '晴',
    'clear sky': '晴',
    'mainly clear': '晴间多云',
    fair: '晴',
    cloudy: '多云',
    overcast: '阴',
    'partly cloudy': '局部多云',
    'mostly cloudy': '多云',
    'few clouds': '少云',
    'scattered clouds': '散云',
    fog: '雾',
    mist: '薄雾',
    haze: '霾',
    drizzle: '毛毛雨',
    rain: '雨',
    'light rain': '小雨',
    'moderate rain': '中雨',
    'heavy rain': '大雨',
    showers: '阵雨',
    'rain showers': '阵雨',
    thunderstorm: '雷雨',
    snow: '雪',
    'light snow': '小雪',
    'heavy snow': '大雪',
    sleet: '雨夹雪',
    hail: '冰雹',
    'fallback estimate': '备用估算',
    'synthetic fallback': '估算天气',
    synthetic: '估算天气',
  }

  return labels[normalized] ?? '天气情况待确认'
}
</script>

<template>
  <article class="bottom-detail-control weather-card-shell floating-surface" aria-label="点位预报详情">
    <header class="detail-header">
      <span class="place-mark" aria-hidden="true">
        <MapPin :size="17" :stroke-width="1.7" />
      </span>
      <span class="place-copy">
        <strong>{{ point.name }}</strong>
        <small>点位预报 · {{ coordinates }} · {{ timeLabel }}</small>
      </span>
      <button class="close-button" type="button" aria-label="关闭底部天气详情" title="关闭" @click="emit('close')">
        <X :size="16" :stroke-width="1.8" />
      </button>
    </header>

    <section class="now-row" aria-label="当前天气">
      <div class="temperature-block">
        <Thermometer :size="26" :stroke-width="1.6" />
        <strong>{{ Math.round(point.temperature) }}°C</strong>
      </div>
      <div class="condition-block">
        <span v-if="conditionText" class="condition-pill">
          <Cloud :size="15" :stroke-width="1.6" />
          {{ conditionText }}
        </span>
        <span v-if="temperatureRange" class="range-text">{{ temperatureRange }}</span>
        <span v-if="apparentTemperature !== undefined" class="range-text">体感 {{ formatTemperature(apparentTemperature) }}</span>
        <span
          v-if="dataSourceLabel"
          class="source-pill"
          :class="{ synthetic: point.isSynthetic || point.dataSource === 'synthetic' }"
        >
          <ShieldAlert :size="14" :stroke-width="1.6" />
          {{ dataSourceLabel }}
        </span>
      </div>
    </section>

    <dl class="metric-grid">
      <div v-for="metric in primaryMetrics" :key="metric.label" class="metric-chip weather-card weather-static-card weather-metric-card">
        <dt>
          <component :is="metric.icon" :size="15" :stroke-width="1.6" />
          <span>{{ metric.label }}</span>
        </dt>
        <dd>{{ metric.value }}</dd>
      </div>
    </dl>

    <section v-if="forecastDays.length" class="forecast-strip" aria-label="点位预报7天趋势">
      <header class="forecast-strip-header">
        <span>7天趋势</span>
        <small>{{ forecastMetaLabel }} · 最高/最低温 · 降雨</small>
      </header>
      <div class="forecast-days" role="list" aria-label="7天点位预报列表">
        <article v-for="day in forecastDays" :key="readForecastDate(day)" class="forecast-day weather-card weather-static-card weather-forecast-card" role="listitem">
          <time class="forecast-date" :datetime="readForecastDate(day)">{{ dayDateLabel(day) }}</time>
          <span class="forecast-condition">
            <CloudRain v-if="dayRainClass(day) === 'wet'" :size="14" :stroke-width="1.7" />
            <Cloud v-else :size="14" :stroke-width="1.7" />
            {{ dayConditionLabel(day) }}
          </span>
          <strong class="forecast-temp">{{ dayTemperatureLabel(day) }}</strong>
          <span class="temp-track" aria-hidden="true">
            <i :style="dayTemperatureStyle(day)" />
          </span>
          <span class="forecast-rain" :class="dayRainClass(day)">{{ dayRainLabel(day) }}</span>
        </article>
      </div>
    </section>

    <section v-if="hourlyTrend.length" class="hourly-strip" aria-label="点位预报小时趋势">
      <header class="forecast-strip-header">
        <span>小时趋势</span>
        <small>{{ hourlyMetaLabel }} · 温度 · 降雨</small>
      </header>
      <div class="hourly-trend" role="list" aria-label="小时点位预报列表">
        <article v-for="sample in hourlyTrend" :key="`${sample.time}-${sample.period}`" class="hourly-sample weather-card weather-static-card weather-hourly-card" role="listitem">
          <time :datetime="sample.time">{{ hourlyTimeLabel(sample) }}</time>
          <span class="period-pill">{{ periodLabel(sample.period) }}</span>
          <strong>{{ formatTemperature(sample.temperature) }}</strong>
          <span class="hourly-condition">{{ dayConditionLabel(sample) }}</span>
          <span class="forecast-rain" :class="hourlyRainClass(sample)">{{ hourlyRainLabel(sample) }}</span>
        </article>
      </div>
    </section>
  </article>
</template>

<style scoped>
.bottom-detail-control {
  position: fixed;
  width: min(620px, calc(100vw - 32px));
  max-height: min(430px, calc(100svh - 174px));
  overflow: auto;
  isolation: isolate;
  overscroll-behavior: contain;
  border-radius: 20px;
  padding: 11px;
  transition:
    box-shadow 200ms ease,
    transform 200ms ease;
}

.bottom-detail-control::before {
  position: absolute;
  inset: 0;
  z-index: -1;
  border-radius: inherit;
  background:
    radial-gradient(circle at 100% 107%, rgba(255, 137, 204, 0.18) 0%, rgba(156, 184, 236, 0.14) 32%, rgba(0, 255, 238, 0.07) 60%, rgba(98, 194, 254, 0.12) 100%),
    linear-gradient(180deg, rgba(255, 255, 255, 0.98), rgba(246, 250, 252, 0.92));
  content: "";
  pointer-events: none;
}

.weather-card-shell::after {
  position: absolute;
  left: -54px;
  bottom: -54px;
  width: 108px;
  height: 108px;
  opacity: 0.72;
  border-top: 1px solid rgba(255, 255, 255, 0.78);
  border-right: 1px solid rgba(255, 255, 255, 0.58);
  border-radius: 44% 16% 44% 0 / 44% 16% 42% 0;
  background: radial-gradient(circle at 30% 107%, rgba(253, 244, 151, 0.32), rgba(255, 83, 212, 0.13) 58%, rgba(98, 194, 254, 0.2) 92%);
  box-shadow: -7px 7px 24px rgba(100, 100, 111, 0.16);
  content: "";
  pointer-events: none;
  transform: translate(-18px, 18px);
  transition:
    opacity 240ms ease,
    transform 240ms ease;
}

.detail-header {
  position: relative;
  display: grid;
  grid-template-columns: 32px minmax(0, 1fr) 34px;
  align-items: center;
  gap: 8px;
}

.place-mark {
  display: grid;
  width: 32px;
  height: 32px;
  place-items: center;
  border-radius: 9px;
  background: var(--app-accent-soft);
  color: #b72c29;
}

.place-copy {
  min-width: 0;
}

.place-copy strong,
.place-copy small {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.place-copy strong {
  color: var(--app-text);
  font-size: 14px;
  font-weight: 750;
}

.place-copy small {
  margin-top: 2px;
  color: var(--app-muted);
  font-size: 11px;
}

.close-button {
  display: grid;
  width: 34px;
  height: 34px;
  place-items: center;
  border: 0;
  border-radius: 9px;
  background: rgba(49, 72, 92, 0.075);
  color: var(--app-text);
  transition:
    background 160ms ease,
    color 160ms ease;
}

.close-button:hover {
  background: var(--app-accent-soft);
  color: var(--app-accent);
}

.now-row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: 11px;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--app-border);
}

.temperature-block {
  display: grid;
  grid-template-columns: 28px auto;
  align-items: end;
  gap: 7px;
  color: var(--app-accent);
}

.temperature-block strong {
  color: var(--app-text);
  font-size: 32px;
  font-weight: 800;
  line-height: 0.95;
}

.condition-block {
  display: flex;
  min-width: 0;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
}

.condition-pill,
.range-text,
.source-pill {
  display: inline-flex;
  align-items: center;
  max-width: 100%;
  min-height: 28px;
  border-radius: 999px;
  padding: 5px 9px;
  background: rgba(49, 72, 92, 0.075);
  color: rgba(31, 41, 51, 0.86);
  font-size: 12px;
  font-weight: 700;
}

.condition-pill {
  gap: 5px;
}

.source-pill {
  gap: 5px;
  background: rgba(46, 125, 92, 0.11);
  color: #2f6d56;
}

.source-pill.synthetic {
  background: rgba(191, 117, 39, 0.13);
  color: #865324;
}

.metric-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 7px;
  margin: 10px 0 0;
}

.metric-chip {
  position: relative;
  display: grid;
  min-height: 48px;
  gap: 4px;
  min-width: 0;
  overflow: hidden;
  border-radius: 16px;
  padding: 8px;
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.68), rgba(49, 72, 92, 0.05)),
    rgba(49, 72, 92, 0.06);
  box-shadow: 0 4px 12px rgba(55, 78, 100, 0.06);
}

.metric-chip::before,
.metric-chip::after,
.forecast-day::before,
.forecast-day::after,
.hourly-sample::before,
.hourly-sample::after {
  position: absolute;
  pointer-events: none;
  content: "";
  transition:
    opacity 220ms ease,
    transform 220ms ease;
}

.metric-chip::before,
.forecast-day::before,
.hourly-sample::before {
  inset: 0;
  opacity: 0;
  background: radial-gradient(circle at 100% 107%, rgba(255, 137, 204, 0.14), rgba(156, 184, 236, 0.12) 34%, rgba(0, 255, 238, 0.06) 62%, rgba(98, 194, 254, 0.12));
}

.metric-chip::after,
.forecast-day::after,
.hourly-sample::after {
  left: -38px;
  bottom: -38px;
  width: 74px;
  height: 74px;
  opacity: 0.62;
  border-top: 1px solid rgba(255, 255, 255, 0.76);
  border-right: 1px solid rgba(255, 255, 255, 0.56);
  border-radius: 44% 16% 44% 0 / 44% 16% 42% 0;
  background: radial-gradient(circle at 30% 107%, rgba(253, 244, 151, 0.3), rgba(255, 83, 212, 0.14) 58%, rgba(98, 194, 254, 0.2) 92%);
  box-shadow: -7px 7px 20px rgba(100, 100, 111, 0.14);
  transform: translate(0, 0);
}

dt {
  position: relative;
  display: flex;
  align-items: center;
  min-width: 0;
  gap: 5px;
  color: rgba(42, 55, 69, 0.66);
  font-size: 11.5px;
}

dd {
  position: relative;
  margin: 0;
  overflow: hidden;
  color: var(--app-text);
  font-size: 13px;
  font-weight: 750;
  font-variant-numeric: tabular-nums;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.forecast-strip,
.hourly-strip {
  margin-top: 10px;
  border-top: 1px solid var(--app-border);
  padding-top: 8px;
}

.forecast-strip-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
}

.forecast-strip-header span {
  color: var(--app-text);
  font-size: 12px;
  font-weight: 800;
}

.forecast-strip-header small {
  overflow: hidden;
  color: var(--app-muted);
  font-size: 10px;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.forecast-days {
  display: grid;
  grid-template-columns: repeat(7, minmax(76px, 1fr));
  gap: 6px;
}

.forecast-day {
  position: relative;
  display: grid;
  min-width: 0;
  min-height: 82px;
  gap: 5px;
  overflow: hidden;
  border-left: 1px solid rgba(49, 72, 92, 0.1);
  border-radius: 16px;
  padding: 7px;
  transition:
    box-shadow 180ms ease,
    transform 180ms ease;
}

.forecast-day:first-child {
  border-left: 0;
}

.forecast-date,
.forecast-condition,
.forecast-temp,
.forecast-rain {
  position: relative;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.forecast-date {
  color: rgba(42, 55, 69, 0.68);
  font-size: 10.5px;
  font-weight: 800;
}

.forecast-condition {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: rgba(31, 41, 51, 0.88);
  font-size: 11.5px;
  font-weight: 750;
}

.forecast-temp {
  color: var(--app-text);
  font-size: 13px;
  font-weight: 850;
  font-variant-numeric: tabular-nums;
}

.temp-track {
  position: relative;
  height: 6px;
  overflow: hidden;
  border-radius: 999px;
  background: linear-gradient(90deg, rgba(28, 122, 209, 0.2), rgba(237, 242, 194, 0.48), rgba(245, 128, 41, 0.22));
}

.temp-track i {
  position: absolute;
  top: 0;
  bottom: 0;
  min-width: 10px;
  border-radius: inherit;
  background: linear-gradient(90deg, #1c7ad1, #edf2c2, #f58029);
  box-shadow: 0 0 0 1px rgba(49, 72, 92, 0.08);
}

.forecast-rain {
  width: fit-content;
  max-width: 100%;
  border-radius: 999px;
  padding: 3px 6px;
  background: rgba(49, 72, 92, 0.07);
  color: rgba(42, 55, 69, 0.68);
  font-size: 10px;
  font-weight: 800;
}

.forecast-rain.wet {
  background: rgba(20, 143, 209, 0.13);
  color: #176d9e;
}

.hourly-trend {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(70px, 1fr);
  gap: 6px;
  overflow-x: auto;
  padding-bottom: 3px;
  overscroll-behavior-inline: contain;
}

.hourly-sample {
  position: relative;
  display: grid;
  min-width: 0;
  min-height: 76px;
  gap: 4px;
  overflow: hidden;
  border-left: 1px solid rgba(49, 72, 92, 0.1);
  border-radius: 16px;
  padding: 7px;
  transition:
    box-shadow 180ms ease,
    transform 180ms ease;
}

.hourly-sample:first-child {
  border-left: 0;
}

.hourly-sample time,
.hourly-sample strong,
.hourly-condition {
  position: relative;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hourly-sample time {
  color: rgba(42, 55, 69, 0.68);
  font-size: 10px;
  font-weight: 800;
}

.period-pill {
  width: fit-content;
  border-radius: 999px;
  padding: 2px 6px;
  background: rgba(216, 67, 63, 0.1);
  color: #b72c29;
  font-size: 10px;
  font-weight: 850;
}

.hourly-sample strong {
  color: var(--app-text);
  font-size: 12px;
  font-weight: 850;
  font-variant-numeric: tabular-nums;
}

.hourly-condition {
  color: rgba(31, 41, 51, 0.78);
  font-size: 10px;
  font-weight: 750;
}

@media (max-width: 1200px) {
  .bottom-detail-control {
    width: auto;
    max-height: min(270px, calc(100svh - 574px));
    overflow: auto;
    border-radius: 10px;
    padding: 10px;
  }

  .now-row {
    grid-template-columns: 1fr;
    gap: 7px;
    margin-top: 8px;
    padding-top: 8px;
  }

  .temperature-block strong {
    font-size: 26px;
  }

  .metric-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
  }

  .forecast-strip-header {
    align-items: start;
    flex-direction: column;
    gap: 2px;
  }

  .forecast-days {
    grid-auto-flow: column;
    grid-auto-columns: 84px;
    grid-template-columns: none;
    overflow-x: auto;
    padding-bottom: 3px;
    overscroll-behavior-inline: contain;
  }

  .forecast-day {
    border-left: 0;
    border-right: 1px solid rgba(49, 72, 92, 0.1);
  }

  .hourly-trend {
    grid-auto-columns: 76px;
  }

  .hourly-sample {
    border-left: 0;
    border-right: 1px solid rgba(49, 72, 92, 0.1);
  }
}
</style>
