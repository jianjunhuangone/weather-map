<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Crosshair, X } from '@lucide/vue'
import type { ExtendedGridWeatherVariable, SampledWeatherValue, WeatherDataSource } from '../../types/weather'

type LayerSample = Omit<SampledWeatherValue, 'variable'> & {
  variable: ExtendedGridWeatherVariable
  dataSource?: WeatherDataSource
  isSynthetic?: boolean
  unavailable?: boolean
}

const props = defineProps<{
  sample: LayerSample
  anchor?: { x: number; y: number }
}>()

const emit = defineEmits<{
  close: []
}>()

const dismissed = ref(false)

const coordinates = computed(() => `${props.sample.lat.toFixed(2)}, ${props.sample.lon.toFixed(2)}`)
const isTileSample = computed(() => props.sample.unit === 'tile' || props.sample.formatted.includes('瓦片图层'))
const isWaveSample = computed(() => props.sample.variable === 'waves')
const waveUnavailable = computed(() => isWaveSample.value && isUnavailableWaveSample(props.sample))
const waveFallback = computed(() => isWaveSample.value && !waveUnavailable.value && isFallbackWaveSample(props.sample))
const readoutText = computed(() => {
  if (isTileSample.value) return '瓦片图层'
  if (waveUnavailable.value) return '暂无海浪数据'
  if (isWaveSample.value) return `${props.sample.value.toFixed(1)} m`
  return props.sample.formatted
})
const layerSourceLabel = computed(() => {
  if (isTileSample.value) return '无网格采样'
  if (waveUnavailable.value) return waveUnavailableReason()
  if (waveFallback.value) return '备用海浪参考 · 非实时'
  if (isWaveSample.value) return '浪高'
  return `${props.sample.label}色场`
})

const anchorStyle = computed(() => {
  if (!props.anchor) return undefined

  const viewportWidth = typeof window === 'undefined' ? 390 : window.innerWidth
  const viewportHeight = typeof window === 'undefined' ? 844 : window.innerHeight
  const isNarrow = viewportWidth <= 1200
  const rightSafe = viewportWidth <= 520 ? 62 : 16
  const bottomSafe = isNarrow ? 294 : 164
  const x = clamp(props.anchor.x, 92, viewportWidth - rightSafe - 92)
  const y = clamp(props.anchor.y, isNarrow ? 138 : 118, viewportHeight - bottomSafe)

  return {
    left: `${x}px`,
    top: `${y}px`,
    transform: 'translate(-50%, -112%)',
  }
})

watch(
  () => [props.sample.lat, props.sample.lon, props.sample.formatted],
  () => {
    dismissed.value = false
  },
)

function closePicker() {
  dismissed.value = true
  emit('close')
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max))
}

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
  return (
    sample.dataSource === 'fallback' ||
    sample.dataSource === 'static-fallback' ||
    /fallback/i.test(sample.formatted)
  )
}

function waveUnavailableReason(): string {
  return '暂无实时海浪数据'
}
</script>

<template>
  <div
    v-if="!dismissed"
    class="picker-control"
    :style="anchorStyle"
    role="status"
    aria-live="polite"
    :aria-label="isTileSample ? `瓦片图层，无网格采样，${coordinates}` : `当前图层采样，${readoutText}，${layerSourceLabel}，${coordinates}`"
  >
    <span class="picker-crosshair" aria-hidden="true">
      <Crosshair :size="32" :stroke-width="1.7" />
    </span>
    <div class="picker-readout floating-surface">
      <button class="close-button" type="button" aria-label="关闭点击读数" title="关闭" @click="closePicker">
        <X :size="14" :stroke-width="1.8" />
      </button>
      <span class="source-label">{{ isTileSample ? '瓦片图层' : '当前图层采样' }}</span>
      <strong>{{ readoutText }}</strong>
      <span class="meta-line">{{ layerSourceLabel }} · {{ coordinates }}</span>
    </div>
  </div>
</template>

<style scoped>
.picker-control {
  display: grid;
  place-items: center;
  pointer-events: none;
}

.picker-crosshair {
  position: relative;
  display: grid;
  width: 44px;
  height: 44px;
  place-items: center;
  border-radius: 50%;
  color: rgba(216, 67, 63, 0.96);
  filter: drop-shadow(0 6px 12px rgba(55, 78, 100, 0.28));
}

.picker-crosshair::before {
  position: absolute;
  width: 9px;
  height: 9px;
  border: 2px solid white;
  border-radius: 50%;
  background: #d8433f;
  box-shadow: 0 0 0 3px rgba(216, 67, 63, 0.16);
  content: "";
}

.picker-readout {
  position: absolute;
  top: 43px;
  width: max-content;
  max-width: min(274px, 78vw);
  border-radius: 9px;
  padding: 8px 33px 10px 11px;
  text-align: center;
  pointer-events: auto;
}

.close-button {
  position: absolute;
  top: 5px;
  right: 5px;
  display: grid;
  width: 22px;
  height: 22px;
  place-items: center;
  border: 0;
  border-radius: 7px;
  background: rgba(49, 72, 92, 0.08);
  color: var(--app-text);
}

.close-button:hover {
  background: rgba(216, 67, 63, 0.12);
  color: var(--app-accent);
}

strong,
span {
  display: block;
}

.source-label {
  width: fit-content;
  margin: 0 auto 6px;
  border-radius: 999px;
  padding: 3px 7px;
  background: rgba(216, 67, 63, 0.12);
  color: #b72c29;
  font-size: 10px;
  font-weight: 800;
  line-height: 1;
}

strong {
  color: var(--app-text);
  font-size: 19px;
  font-weight: 750;
  line-height: 1;
}

.meta-line {
  margin-top: 4px;
  overflow: hidden;
  color: var(--app-muted);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
