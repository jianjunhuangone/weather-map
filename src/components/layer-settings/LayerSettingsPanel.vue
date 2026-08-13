<script setup lang="ts">
import { computed } from 'vue'
import { Gauge, Layers, Mountain, Sparkles, Wind } from '@lucide/vue'
import { isDisabledRasterWeatherLayerId, isRasterWeatherLayerId, type DisabledRasterWeatherLayerId, type ForecastModel, type MarineGridWeatherVariable, type PerformanceLevel, type WeatherLayerId, type WeatherLevel } from '../../types/weather'

type SelectableLayerId = WeatherLayerId | MarineGridWeatherVariable | DisabledRasterWeatherLayerId

const props = withDefaults(defineProps<{
  activeLayer: SelectableLayerId
  model: ForecastModel
  level: WeatherLevel
  opacity: number
  particlesEnabled: boolean
  isolinesEnabled: boolean
  performanceLevel?: PerformanceLevel
}>(), {
  performanceLevel: 'auto',
})

const emit = defineEmits<{
  'update:model': [model: ForecastModel]
  'update:level': [level: WeatherLevel]
  'update:opacity': [opacity: number]
  'update:particles-enabled': [enabled: boolean]
  'update:isolines-enabled': [enabled: boolean]
  'update:performance-level': [level: PerformanceLevel]
}>()

type LayerMeta = { label: string; unit: string; source?: string; time?: string }

const removedLayerMeta: LayerMeta = { label: '图层已移除', unit: '不可用', source: '请切换其他图层', time: '不可用' }

const layerLabels: Partial<Record<SelectableLayerId, LayerMeta>> = {
  wind: { label: '风场', unit: 'm/s' },
  temperature: { label: '温度', unit: '°C' },
  rain: { label: '降雨', unit: 'mm/h' },
  clouds: { label: '云量', unit: '%' },
  pressure: { label: '气压', unit: 'hPa' },
  waves: { label: '波浪', unit: 'm', source: '公开海浪预报/备用参考', time: '海面' },
  radar: { label: '雷达', unit: '公开瓦片', source: '公开降水雷达瓦片', time: '随瓦片更新' },
  satellite: { label: '卫星', unit: '公开瓦片', source: '近实时卫星云图瓦片', time: '随瓦片更新' },
}

const modelOptions: Array<{ value: ForecastModel; label: string }> = [
  { value: 'gfs', label: 'GFS预设' },
  { value: 'ecmwf', label: 'ECMWF预设' },
  { value: 'cma', label: 'CMA预设' },
]

const levelOptions: Array<{ value: WeatherLevel; label: string }> = [
  { value: 'surface', label: '地面' },
  { value: '850', label: '850 hPa' },
  { value: '500', label: '500 hPa' },
]

const performanceOptions: Array<{ value: PerformanceLevel; label: string; title: string }> = [
  { value: 'auto', label: '自动', title: '自动调整地图和动画渲染质量' },
  { value: 'low', label: '低', title: '低渲染质量，优先流畅' },
  { value: 'medium', label: '中', title: '中等渲染质量' },
  { value: 'high', label: '高', title: '高渲染质量' },
  { value: 'ultra', label: '极致', title: '极致渲染质量' },
]

const isRemovedLayer = computed(() => !layerLabels[props.activeLayer])
const activeLayerMeta = computed(() => layerLabels[props.activeLayer] ?? removedLayerMeta)
const rasterLayer = computed(() => isRemovedLayer.value || isRasterWeatherLayerId(props.activeLayer as WeatherLayerId) || isDisabledRasterWeatherLayerId(props.activeLayer))
const wavesLayer = computed(() => props.activeLayer === 'waves')
const opacityPercent = computed(() => Math.round(props.opacity * 100))
const particlesRelevant = computed(() => !rasterLayer.value && props.activeLayer === 'wind')
const isolinesRelevant = computed(() => !rasterLayer.value && props.activeLayer === 'pressure')
const selectedModelLabel = computed(() => modelOptions.find((option) => option.value === props.model)?.label ?? props.model.toUpperCase())
const selectedLevelLabel = computed(() => levelOptions.find((option) => option.value === props.level)?.label ?? props.level)
const colorFieldLabel = computed(() => {
  if (rasterLayer.value) return '瓦片图层'
  if (props.activeLayer === 'wind') return '风速色场'
  if (props.activeLayer === 'temperature') return '冷暖温度色场'
  if (wavesLayer.value) return '浪高色标'
  return `${activeLayerMeta.value.label}颜色场`
})
const opacityLabel = computed(() => `${rasterLayer.value ? '瓦片' : colorFieldLabel.value}透明度`)
const particleStatusLabel = computed(() => (props.particlesEnabled ? '粒子开' : '粒子关'))
const particleToggleLabel = computed(() => {
  if (props.activeLayer === 'wind') return '风场粒子'
  if (wavesLayer.value) return '海浪粒子'
  return '粒子'
})
const isolineStatusLabel = computed(() => (props.isolinesEnabled ? '等值线开' : '等值线关'))
const isolineToggleLabel = computed(() => (isolinesRelevant.value ? '等压线' : '气压线'))
const mvpSourceLabel = 'Open-Meteo MVP'
const layerSourceLabel = computed(() => activeLayerMeta.value.source ?? mvpSourceLabel)
const layerTimeLabel = computed(() => activeLayerMeta.value.time ?? selectedLevelLabel.value)
const levelSectionLabel = computed(() => (wavesLayer.value ? '海面' : '高度层'))
const selectedPerformanceLabel = computed(
  () => performanceOptions.find((option) => option.value === props.performanceLevel)?.label ?? '自动',
)

function updateOpacity(event: Event) {
  emit('update:opacity', Number((event.target as HTMLInputElement).value) / 100)
}
</script>

<template>
  <aside class="settings-control settings-card-shell floating-surface" aria-label="图层设置">
    <header class="panel-header">
      <span class="header-icon">
        <Layers :size="18" :stroke-width="1.6" />
      </span>
      <span>
        <strong>{{ activeLayerMeta.label }}</strong>
        <small>{{ activeLayerMeta.unit }} · {{ colorFieldLabel }} · {{ layerSourceLabel }}</small>
      </span>
    </header>

    <div class="status-row" aria-label="当前图层状态">
      <span>{{ rasterLayer ? layerSourceLabel : selectedModelLabel }}</span>
      <span>{{ layerTimeLabel }}</span>
      <span>{{ rasterLayer ? '无网格采样' : wavesLayer ? '浪高采样' : particleStatusLabel }}</span>
      <span :class="{ active: isolinesRelevant && isolinesEnabled }">{{ rasterLayer ? '无等值线' : wavesLayer ? '可显示备用参考' : isolineStatusLabel }}</span>
    </div>

    <section v-if="!rasterLayer" class="setting-group settings-card" aria-label="模型预设">
      <div class="group-label">
        <Gauge :size="15" :stroke-width="1.6" />
        <span>模型预设</span>
        <small>非官方直连</small>
      </div>
      <div class="segmented">
        <button
          v-for="option in modelOptions"
          :key="option.value"
          type="button"
          :class="{ active: option.value === model }"
          :aria-pressed="option.value === model"
          :title="`切换模型预设：${option.label}，${mvpSourceLabel}`"
          @click="emit('update:model', option.value)"
        >
          {{ option.label }}
        </button>
      </div>
    </section>

    <section v-if="!rasterLayer" class="setting-group settings-card" :aria-label="levelSectionLabel">
      <div class="group-label">
        <Mountain :size="15" :stroke-width="1.6" />
        <span>{{ levelSectionLabel }}</span>
      </div>
      <div v-if="wavesLayer" class="segmented single-segmented">
        <button type="button" class="active" aria-pressed="true" title="波浪图层固定为海面">
          海面
        </button>
      </div>
      <div v-else class="segmented">
        <button
          v-for="option in levelOptions"
          :key="option.value"
          type="button"
          :class="{ active: option.value === level }"
          :aria-pressed="option.value === level"
          :title="`切换高度层：${option.label}`"
          @click="emit('update:level', option.value)"
        >
          {{ option.label }}
        </button>
      </div>
    </section>

    <section class="setting-group settings-card" :aria-label="opacityLabel">
      <div class="group-label split">
        <span>{{ opacityLabel }}</span>
        <output>{{ opacityPercent }}%</output>
      </div>
      <input
        class="opacity-slider"
        type="range"
        min="0"
        max="100"
        step="1"
        :value="opacityPercent"
        :aria-label="opacityLabel"
        @input="updateOpacity"
      >
    </section>

    <section class="setting-group performance-group settings-card" aria-label="地图动画渲染质量">
      <div class="group-label split">
        <span>性能档位</span>
        <small>渲染质量 · {{ selectedPerformanceLabel }}</small>
      </div>
      <div class="segmented performance-segmented" role="group" aria-label="地图动画渲染质量">
        <button
          v-for="option in performanceOptions"
          :key="option.value"
          type="button"
          :class="{ active: option.value === performanceLevel }"
          :aria-pressed="option.value === performanceLevel"
          :title="option.title"
          @click="emit('update:performance-level', option.value)"
        >
          {{ option.label }}
        </button>
      </div>
    </section>

    <section v-if="rasterLayer" class="raster-state settings-card" aria-label="瓦片图层状态">
      <span>公开瓦片源</span>
      <span>无网格采样</span>
      <span>不使用粒子</span>
    </section>

    <section v-else class="setting-toggles" aria-label="显示选项">
      <label class="toggle-row" :class="{ quiet: !particlesRelevant }">
        <span class="toggle-copy">
          <Wind :size="16" :stroke-width="1.6" />
          <span>{{ particleToggleLabel }}</span>
        </span>
        <input
          type="checkbox"
          :aria-label="`显示${particleToggleLabel}`"
          :checked="particlesEnabled"
          @change="emit('update:particles-enabled', ($event.target as HTMLInputElement).checked)"
        >
        <span class="switch" aria-hidden="true" />
      </label>

      <label class="toggle-row isobar-row" :class="{ quiet: !isolinesRelevant, highlighted: isolinesRelevant }">
        <span class="toggle-copy">
          <Sparkles :size="16" :stroke-width="1.6" />
          <span>{{ isolineToggleLabel }}</span>
          <strong>{{ isolinesEnabled ? '开' : '关' }}</strong>
        </span>
        <input
          type="checkbox"
          :aria-label="`${isolineToggleLabel}${isolinesEnabled ? '已开启' : '已关闭'}`"
          :checked="isolinesEnabled"
          @change="emit('update:isolines-enabled', ($event.target as HTMLInputElement).checked)"
        >
        <span class="switch" aria-hidden="true" />
      </label>
    </section>
  </aside>
</template>

<style scoped>
.settings-control {
  width: 272px;
  position: absolute;
  overflow: hidden;
  isolation: isolate;
  border-radius: 22px 0 0 22px;
  padding: 12px;
  transition:
    box-shadow 200ms ease,
    transform 200ms ease;
}

.settings-control::before {
  position: absolute;
  inset: 0;
  z-index: -1;
  border-radius: inherit;
  background:
    radial-gradient(circle at 100% 107%, rgba(255, 137, 204, 0.16) 0%, rgba(156, 184, 236, 0.12) 34%, rgba(0, 255, 238, 0.06) 62%, rgba(98, 194, 254, 0.11) 100%),
    linear-gradient(180deg, rgba(255, 255, 255, 0.98), rgba(246, 250, 252, 0.92));
  content: "";
  pointer-events: none;
}

.settings-card-shell::after {
  position: absolute;
  left: -52px;
  bottom: -52px;
  width: 104px;
  height: 104px;
  opacity: 0.7;
  border-top: 1px solid rgba(255, 255, 255, 0.78);
  border-right: 1px solid rgba(255, 255, 255, 0.58);
  border-radius: 44% 16% 44% 0 / 44% 16% 42% 0;
  background: radial-gradient(circle at 30% 107%, rgba(253, 244, 151, 0.3), rgba(255, 83, 212, 0.13) 58%, rgba(98, 194, 254, 0.19) 92%);
  box-shadow: -7px 7px 24px rgba(100, 100, 111, 0.15);
  content: "";
  pointer-events: none;
  transform: translate(-18px, 18px);
  transition:
    opacity 240ms ease,
    transform 240ms ease;
}

.settings-card-shell:hover {
  box-shadow:
    0 20px 40px rgba(55, 78, 100, 0.17),
    inset 0 1px 0 rgba(255, 255, 255, 0.78);
  transform: scale(1.006);
}

.settings-card-shell:hover::after {
  opacity: 1;
  transform: translate(0, 0);
}

.panel-header {
  position: relative;
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr);
  align-items: center;
  gap: 9px;
  padding-bottom: 11px;
  border-bottom: 1px solid var(--app-border);
}

.status-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 5px;
  margin-top: 10px;
}

.status-row span {
  position: relative;
  overflow: hidden;
  border-radius: 999px;
  padding: 4px 6px;
  background: rgba(49, 72, 92, 0.065);
  color: rgba(42, 55, 69, 0.72);
  font-size: 10px;
  font-weight: 800;
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
  transition:
    background 180ms ease,
    box-shadow 180ms ease,
    transform 180ms ease;
}

.status-row span::before,
.raster-state span::before {
  position: absolute;
  inset: 0;
  opacity: 0;
  background: radial-gradient(circle at 100% 107%, rgba(255, 137, 204, 0.14), rgba(156, 184, 236, 0.1) 34%, rgba(98, 194, 254, 0.12));
  content: "";
  pointer-events: none;
  transition: opacity 180ms ease;
}

.status-row span:hover,
.raster-state span:hover {
  box-shadow: 0 6px 14px rgba(55, 78, 100, 0.08);
  transform: scale(1.015);
}

.status-row span:hover::before,
.raster-state span:hover::before {
  opacity: 1;
}

.status-row span.active {
  background: rgba(216, 67, 63, 0.12);
  color: #b72c29;
}

.header-icon {
  display: grid;
  width: 34px;
  height: 34px;
  place-items: center;
  border-radius: 8px;
  background: var(--app-accent-soft);
  color: #b72c29;
}

.panel-header strong,
.panel-header small {
  display: block;
}

.panel-header > span:last-child {
  min-width: 0;
}

.panel-header strong {
  color: var(--app-text);
  font-size: 14px;
  font-weight: 750;
}

.panel-header small {
  margin-top: 2px;
  overflow: hidden;
  color: var(--app-muted);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.setting-group {
  position: relative;
  display: grid;
  gap: 8px;
  overflow: hidden;
  border-radius: 14px;
  padding: 10px;
  margin-top: 10px;
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.58), rgba(49, 72, 92, 0.035)),
    rgba(49, 72, 92, 0.035);
  transition:
    box-shadow 180ms ease,
    transform 180ms ease;
}

.setting-group::before,
.setting-group::after,
.raster-state::after {
  position: absolute;
  pointer-events: none;
  content: "";
  transition:
    opacity 220ms ease,
    transform 220ms ease;
}

.setting-group::before {
  inset: 0;
  opacity: 0;
  background: radial-gradient(circle at 100% 107%, rgba(255, 137, 204, 0.13), rgba(156, 184, 236, 0.1) 34%, rgba(98, 194, 254, 0.12));
}

.setting-group::after,
.raster-state::after {
  left: -38px;
  bottom: -38px;
  width: 74px;
  height: 74px;
  opacity: 0;
  border-top: 1px solid rgba(255, 255, 255, 0.74);
  border-right: 1px solid rgba(255, 255, 255, 0.54);
  border-radius: 44% 16% 44% 0 / 44% 16% 42% 0;
  background: radial-gradient(circle at 30% 107%, rgba(253, 244, 151, 0.28), rgba(255, 83, 212, 0.13) 58%, rgba(98, 194, 254, 0.18) 92%);
  transform: translate(-14px, 14px);
}

.setting-group:hover {
  box-shadow: 0 10px 20px rgba(55, 78, 100, 0.09);
  transform: scale(1.012);
}

.raster-state:hover {
  box-shadow: 0 10px 20px rgba(55, 78, 100, 0.09);
  transform: scale(1.012);
}

.setting-group:hover::before,
.setting-group:hover::after,
.raster-state:hover::after {
  opacity: 1;
  transform: translate(0, 0);
}

.group-label {
  position: relative;
  display: flex;
  align-items: center;
  gap: 6px;
  color: rgba(42, 55, 69, 0.78);
  font-size: 12px;
  font-weight: 700;
}

.group-label small {
  margin-left: auto;
  overflow: hidden;
  color: rgba(42, 55, 69, 0.54);
  font-size: 10px;
  font-weight: 800;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.group-label.split {
  justify-content: space-between;
}

output {
  color: var(--app-text);
  font-variant-numeric: tabular-nums;
}

.segmented {
  position: relative;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 4px;
  border-radius: 9px;
  padding: 4px;
  background: rgba(49, 72, 92, 0.075);
}

.segmented button {
  min-width: 0;
  border: 0;
  border-radius: 7px;
  padding: 7px 5px;
  background: transparent;
  color: rgba(42, 55, 69, 0.72);
  font-size: 12px;
  font-weight: 700;
  transition:
    background 160ms ease,
    color 160ms ease,
    box-shadow 160ms ease;
}

.segmented button.active {
  background: #d8433f;
  color: white;
  box-shadow:
    0 5px 12px rgba(120, 22, 20, 0.2),
    inset 0 1px 0 rgba(255, 255, 255, 0.22);
}

.segmented button:active {
  transform: translateY(1px);
}

.single-segmented {
  grid-template-columns: minmax(0, 1fr);
}

.performance-group {
  padding-top: 10px;
}

.performance-segmented {
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 3px;
}

.performance-segmented button {
  padding: 7px 2px;
  font-size: 11px;
}

.opacity-slider {
  position: relative;
  width: 100%;
  accent-color: #d8433f;
}

.setting-toggles {
  display: grid;
  gap: 8px;
  margin-top: 12px;
}

.raster-state {
  position: relative;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 5px;
  overflow: hidden;
  border-radius: 14px;
  padding: 10px;
  margin-top: 10px;
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.58), rgba(49, 72, 92, 0.035)),
    rgba(49, 72, 92, 0.035);
  transition:
    box-shadow 180ms ease,
    transform 180ms ease;
}

.raster-state span {
  position: relative;
  overflow: hidden;
  border-radius: 999px;
  padding: 6px 7px;
  background: rgba(49, 72, 92, 0.07);
  color: rgba(42, 55, 69, 0.72);
  font-size: 10px;
  font-weight: 800;
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
  transition:
    box-shadow 180ms ease,
    transform 180ms ease;
}

.toggle-row {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 40px;
  align-items: center;
  min-height: 44px;
  gap: 9px;
  border-radius: 8px;
  padding: 8px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.72), rgba(49, 72, 92, 0.045));
  color: rgba(31, 41, 51, 0.9);
  box-shadow: inset 0 0 0 1px rgba(49, 72, 92, 0.045);
}

.toggle-row.quiet {
  color: rgba(42, 55, 69, 0.55);
}

.toggle-row.highlighted {
  background: rgba(216, 67, 63, 0.085);
  box-shadow: inset 0 0 0 1px rgba(216, 67, 63, 0.18);
}

.toggle-copy {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  font-weight: 700;
}

.toggle-copy strong {
  margin-left: auto;
  border-radius: 999px;
  padding: 2px 6px;
  background: rgba(49, 72, 92, 0.1);
  color: rgba(31, 41, 51, 0.78);
  font-size: 10px;
  font-weight: 850;
}

.toggle-row.highlighted .toggle-copy strong {
  background: rgba(216, 67, 63, 0.14);
  color: #b72c29;
}

.toggle-row input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}

.switch {
  position: relative;
  width: 38px;
  height: 22px;
  border-radius: 999px;
  background: rgba(49, 72, 92, 0.22);
  transition:
    background 160ms ease,
    box-shadow 160ms ease;
}

.switch::after {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: white;
  content: "";
  transition: transform 160ms ease;
}

input:checked + .switch {
  background: #d8433f;
}

input:focus-visible + .switch {
  outline: 2px solid rgba(216, 67, 63, 0.82);
  outline-offset: 2px;
}

input:checked + .switch::after {
  transform: translateX(16px);
}

@media (max-width: 1200px) {
  .settings-control {
    width: auto;
    max-height: min(292px, calc(100svh - 528px));
    max-width: none;
    overflow: auto;
    border-radius: 9px;
  }

  .segmented {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .segmented button {
    padding-inline: 3px;
    font-size: 11px;
  }

  .setting-group,
  .raster-state {
    margin-top: 8px;
    padding: 8px;
  }
}
</style>
