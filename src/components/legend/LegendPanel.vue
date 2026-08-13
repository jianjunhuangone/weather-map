<script setup lang="ts">
import { computed } from 'vue'
import { CloudRain, Cloudy, Gauge, RadioTower, Satellite, Thermometer, Waves, Wind } from '@lucide/vue'
import { isDisabledRasterWeatherLayerId, isRasterWeatherLayerId, type DisabledRasterWeatherLayerId, type ExtendedGridWeatherVariable, type MarineGridWeatherVariable, type RasterOverlayId, type SampledWeatherValue, type WeatherDataSource, type WeatherLayerId } from '../../types/weather'

type SelectableLayerId = WeatherLayerId | MarineGridWeatherVariable | DisabledRasterWeatherLayerId
type LayerSample = Omit<SampledWeatherValue, 'variable'> & {
  variable: ExtendedGridWeatherVariable
  dataSource?: WeatherDataSource
  isSynthetic?: boolean
  unavailable?: boolean
}

const props = defineProps<{
  layer: SelectableLayerId
  sample: LayerSample | null
}>()

type LegendDefinition = {
  label: string
  unit: string
  values: string[]
  gradient: string
  badge: string
  source?: string
  bands?: Array<{ label: string; color: string }>
  ariaLabel: string
  icon: unknown
}

type RasterLegendDefinition = Pick<LegendDefinition, 'label' | 'unit' | 'badge' | 'ariaLabel' | 'icon'> & {
  source: string
  status: string
}

const legends: Record<ExtendedGridWeatherVariable, LegendDefinition> = {
  wind: {
    label: '风场',
    unit: 'm/s',
    values: ['0', '2', '4', '6', '10', '15', '20', '30'],
    gradient: 'linear-gradient(90deg, #0a2e47, #1aadc7, #c2db47, #f57a29, #c73894)',
    badge: '风速色标',
    ariaLabel: '风场颜色场，单位m/s',
    icon: Wind,
  },
  temperature: {
    label: '温度',
    unit: '°C',
    values: ['-40', '-30', '-20', '-10', '0', '10', '20', '30', '40'],
    gradient: 'linear-gradient(90deg, #2e2485, #1c7ad1, #edf2c2, #f58029, #9e1a29)',
    badge: '冷暖色标',
    bands: [
      { label: '低温冷色', color: '#1c7ad1' },
      { label: '温和', color: '#edf2c2' },
      { label: '高温暖色', color: '#f58029' },
    ],
    ariaLabel: '温度冷暖色场，低温为蓝紫冷色，中间为浅色，高温为橙红暖色，单位°C',
    icon: Thermometer,
  },
  rain: {
    label: '降雨',
    unit: 'mm/h',
    values: ['0', '1', '3', '5', '10', '20', '50'],
    gradient: 'linear-gradient(90deg, rgba(12,52,126,0.18), #0d96eb, #35c56c, #f6c61a, #a90f92)',
    badge: '颜色场',
    ariaLabel: '降雨颜色场，单位mm/h',
    icon: CloudRain,
  },
  clouds: {
    label: '云量',
    unit: '%',
    values: ['0', '20', '40', '60', '80', '100'],
    gradient: 'linear-gradient(90deg, rgba(143,158,168,0.18), #8f9ea8, #b7c0c3, #dce0da, #fffff5)',
    badge: '颜色场',
    ariaLabel: '云量颜色场，单位%',
    icon: Cloudy,
  },
  pressure: {
    label: '气压',
    unit: 'hPa',
    values: ['960', '980', '1000', '1020', '1040'],
    gradient: 'linear-gradient(90deg, #382e7a, #1a6bb3, #3da88a, #e6b847, #b8383d)',
    badge: '颜色场',
    ariaLabel: '气压颜色场，单位hPa',
    icon: Gauge,
  },
  waves: {
    label: '波浪',
    unit: 'm',
    values: ['0', '1', '2', '4', '6', '9', '12'],
    gradient: 'linear-gradient(90deg, #dff6fb, #80c9e7, #2f8fd0, #2255a4, #5a2f90, #b33268)',
    badge: '浪高色标',
    ariaLabel: '波浪浪高色标，单位m',
    icon: Waves,
  },
}

const removedRasterLegend: RasterLegendDefinition = {
  label: '图层已移除',
  unit: '不可用',
  badge: '不可用',
  ariaLabel: '该图层已移除，请切换其他图层',
  icon: RadioTower,
  source: '请切换其他图层',
  status: '不可用',
}

const rasterLegends: Partial<Record<RasterOverlayId, RasterLegendDefinition>> = {
  radar: {
    label: '雷达',
    unit: '公开瓦片',
    badge: '瓦片图层',
    ariaLabel: '雷达公开瓦片图层，无网格采样',
    icon: RadioTower,
    source: '公开降水雷达瓦片',
    status: '无网格采样',
  },
  satellite: {
    label: '卫星',
    unit: '公开瓦片',
    badge: '瓦片图层',
    ariaLabel: '卫星近实时云图瓦片，无网格采样',
    icon: Satellite,
    source: '近实时卫星云图瓦片',
    status: '无网格采样',
  },
}

const satelliteRasterLegend: RasterLegendDefinition = {
  label: '\u536b\u661f',
  unit: '\u516c\u5f00\u74e6\u7247',
  badge: '\u74e6\u7247\u56fe\u5c42',
  ariaLabel: '\u536b\u661f\u8fd1\u5b9e\u65f6\u4e91\u56fe\u74e6\u7247\uff0c\u65e0\u7f51\u683c\u91c7\u6837',
  icon: Satellite,
  source: '\u8fd1\u5b9e\u65f6\u536b\u661f\u4e91\u56fe\u74e6\u7247',
  status: '\u65e0\u7f51\u683c\u91c7\u6837',
}

const isRasterLayer = computed(() => isRasterWeatherLayerId(props.layer as WeatherLayerId) || isDisabledRasterWeatherLayerId(props.layer))
const removedLayer = computed(() => !isRasterLayer.value && !legends[props.layer as ExtendedGridWeatherVariable])
const rasterStateVisible = computed(() => isRasterLayer.value || removedLayer.value)
const scalarLegend = computed<LegendDefinition>(() => {
  if (isRasterLayer.value) return legends.wind
  return legends[props.layer as ExtendedGridWeatherVariable] ?? legends.wind
})
const rasterLegend = computed<RasterLegendDefinition>(() => {
  if (!isRasterLayer.value) return rasterLegends.radar ?? removedRasterLegend
  if (props.layer === 'satellite') return satelliteRasterLegend
  return rasterLegends[props.layer as RasterOverlayId] ?? removedRasterLegend
})
const legend = computed(() => (removedLayer.value ? removedRasterLegend : isRasterLayer.value ? rasterLegend.value : scalarLegend.value))
const legendBands = computed(() => scalarLegend.value.bands ?? [])

const sampleText = computed(() => {
  if (removedLayer.value) return removedRasterLegend.status
  if (isRasterLayer.value) return rasterLegend.value.status
  if (props.layer === 'waves') {
    if (!props.sample || props.sample.variable !== 'waves' || isUnavailableWaveSample(props.sample)) return '暂无海浪数据'
    if (isFallbackWaveSample(props.sample)) return `${props.sample.value.toFixed(1)} m 备用参考`
    return `${props.sample.value.toFixed(1)} m 浪高`
  }
  if (!props.sample || props.sample.variable !== props.layer) return '暂无数值'
  return props.sample.formatted
})

function isUnavailableWaveSample(sample: LayerSample): boolean {
  return (
    !Number.isFinite(sample.value) ||
    sample.isSynthetic === true ||
    sample.unavailable === true ||
    sample.dataSource === 'synthetic' ||
    sample.dataSource === 'unavailable' ||
    /unavailable|暂无|noData/i.test(sample.formatted)
  )
}

function isFallbackWaveSample(sample: LayerSample): boolean {
  return sample.dataSource === 'fallback' || sample.dataSource === 'static-fallback' || /fallback/i.test(sample.formatted)
}
</script>

<template>
  <aside class="legend-control legend-card floating-surface" aria-label="天气图例">
    <header>
      <span class="legend-icon">
        <component :is="legend.icon" :size="17" :stroke-width="1.6" />
      </span>
      <span>
        <strong>{{ legend.label }}</strong>
        <small>{{ legend.unit }} · {{ rasterStateVisible ? '瓦片源' : '实时色标' }}</small>
      </span>
      <output class="sample-pill">{{ sampleText }}</output>
    </header>

    <div v-if="rasterStateVisible" class="raster-legend-state" role="img" :aria-label="legend.ariaLabel">
      <span class="scale-badge">{{ legend.badge }}</span>
      <strong>{{ rasterLegend.source }}</strong>
      <small>{{ rasterLegend.status }}</small>
    </div>

    <div v-else class="scale-row">
      <span class="scale-badge">{{ legend.badge }}</span>
      <div
        class="scale"
        :style="{ background: scalarLegend.gradient }"
        :aria-label="scalarLegend.ariaLabel"
        role="img"
      />
    </div>
    <div v-if="!rasterStateVisible && legendBands.length" class="band-labels" aria-hidden="true">
      <span v-for="band in legendBands" :key="band.label">
        <i :style="{ background: band.color }" />
        {{ band.label }}
      </span>
    </div>
    <div v-if="!rasterStateVisible" class="ticks" aria-hidden="true">
      <span v-for="value in scalarLegend.values" :key="value">{{ value }}</span>
    </div>
  </aside>
</template>

<style scoped>
.legend-control {
  width: min(392px, calc(100vw - 36px));
  position: relative;
  overflow: hidden;
  isolation: isolate;
  border-radius: 9px;
  padding: 10px 11px 9px;
}

.legend-control::before {
  position: absolute;
  inset: 0;
  z-index: -1;
  border-radius: inherit;
  background:
    radial-gradient(circle at 0% 100%, rgba(47, 142, 216, 0.1), transparent 36%),
    radial-gradient(circle at 100% 0%, rgba(216, 67, 63, 0.07), transparent 32%);
  content: "";
  pointer-events: none;
}

.legend-card::after {
  position: absolute;
  left: -42px;
  bottom: -42px;
  width: 82px;
  height: 82px;
  opacity: 0;
  border-top: 1px solid rgba(255, 255, 255, 0.74);
  border-right: 1px solid rgba(255, 255, 255, 0.56);
  border-radius: 44% 16% 44% 0 / 44% 16% 42% 0;
  background: radial-gradient(circle at 30% 107%, rgba(253, 244, 151, 0.28), rgba(255, 83, 212, 0.13) 58%, rgba(98, 194, 254, 0.18) 92%);
  box-shadow: -7px 7px 20px rgba(100, 100, 111, 0.13);
  content: "";
  pointer-events: none;
  transform: translate(-14px, 14px);
  transition:
    opacity 220ms ease,
    transform 220ms ease;
}

.legend-card {
  transition:
    box-shadow 180ms ease,
    transform 180ms ease;
}

.legend-card:hover {
  box-shadow:
    0 18px 34px rgba(55, 78, 100, 0.16),
    inset 0 1px 0 rgba(255, 255, 255, 0.76);
  transform: scale(1.01);
}

.legend-card:hover::after {
  opacity: 1;
  transform: translate(0, 0);
}

header {
  position: relative;
  display: grid;
  grid-template-columns: 30px minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
  margin-bottom: 9px;
}

.legend-icon {
  display: grid;
  width: 30px;
  height: 30px;
  place-items: center;
  border-radius: 8px;
  background: var(--app-accent-soft);
  color: #b72c29;
}

strong,
small {
  display: block;
}

strong {
  color: var(--app-text);
  font-size: 13px;
  font-weight: 800;
}

small {
  color: var(--app-muted);
  font-size: 11px;
}

.sample-pill {
  max-width: 138px;
  overflow: hidden;
  border-radius: 999px;
  padding: 5px 8px;
  background: rgba(49, 72, 92, 0.08);
  color: var(--app-text);
  font-size: 12px;
  font-weight: 750;
  font-variant-numeric: tabular-nums;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.scale-row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: 8px;
}

.scale-badge {
  border-radius: 999px;
  padding: 4px 7px;
  background: rgba(49, 72, 92, 0.08);
  color: rgba(31, 41, 51, 0.76);
  font-size: 10px;
  font-weight: 750;
  white-space: nowrap;
}

.scale {
  height: 14px;
  border: 1px solid rgba(49, 72, 92, 0.18);
  border-radius: 999px;
  box-shadow:
    0 1px 0 rgba(255, 255, 255, 0.74),
    inset 0 0 0 1px rgba(255, 255, 255, 0.42);
}

.raster-legend-state {
  position: relative;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
  overflow: hidden;
  border-radius: 9px;
  padding: 8px;
  background: rgba(49, 72, 92, 0.07);
  transition:
    box-shadow 180ms ease,
    transform 180ms ease;
}

.raster-legend-state::before,
.raster-legend-state::after {
  position: absolute;
  pointer-events: none;
  content: "";
  transition:
    opacity 220ms ease,
    transform 220ms ease;
}

.raster-legend-state::before {
  inset: 0;
  opacity: 0;
  background: radial-gradient(circle at 100% 107%, rgba(255, 137, 204, 0.14), rgba(156, 184, 236, 0.1) 34%, rgba(98, 194, 254, 0.12));
}

.raster-legend-state::after {
  left: -38px;
  bottom: -38px;
  width: 74px;
  height: 74px;
  opacity: 0;
  border-top: 1px solid rgba(255, 255, 255, 0.76);
  border-right: 1px solid rgba(255, 255, 255, 0.56);
  border-radius: 44% 16% 44% 0 / 44% 16% 42% 0;
  background: radial-gradient(circle at 30% 107%, rgba(253, 244, 151, 0.3), rgba(255, 83, 212, 0.14) 58%, rgba(98, 194, 254, 0.2) 92%);
  transform: translate(-14px, 14px);
}

.raster-legend-state:hover {
  box-shadow: 0 10px 20px rgba(55, 78, 100, 0.1);
  transform: scale(1.018);
}

.raster-legend-state:hover::before,
.raster-legend-state:hover::after {
  opacity: 1;
  transform: translate(0, 0);
}

.raster-legend-state strong,
.raster-legend-state small {
  position: relative;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.raster-legend-state strong {
  color: var(--app-text);
  font-size: 12px;
  font-weight: 800;
}

.raster-legend-state small {
  color: var(--app-muted);
  font-size: 10px;
  font-weight: 800;
}

.band-labels {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  margin-top: 7px;
  color: rgba(42, 55, 69, 0.76);
  font-size: 10px;
  font-weight: 750;
}

.band-labels span {
  display: inline-flex;
  min-width: 0;
  align-items: center;
  gap: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.band-labels span:nth-child(2) {
  justify-content: center;
}

.band-labels span:last-child {
  justify-content: flex-end;
}

.band-labels i {
  width: 7px;
  height: 7px;
  flex: 0 0 auto;
  border: 1px solid rgba(49, 72, 92, 0.16);
  border-radius: 50%;
}

.ticks {
  display: flex;
  justify-content: space-between;
  gap: 4px;
  margin-top: 6px;
  color: var(--app-muted);
  font-size: 9.5px;
  font-variant-numeric: tabular-nums;
}
</style>
