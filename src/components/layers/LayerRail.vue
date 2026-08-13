<script setup lang="ts">
import { CloudRain, Cloudy, Gauge, RadioTower, Satellite, Thermometer, Waves, Wind } from '@lucide/vue'
import type { DisabledRasterWeatherLayerId, MarineGridWeatherVariable, WeatherLayerId } from '../../types/weather'

type SelectableLayerId = WeatherLayerId | MarineGridWeatherVariable | DisabledRasterWeatherLayerId

const props = defineProps<{
  activeLayer: SelectableLayerId
}>()

const emit = defineEmits<{
  'select-layer': [layer: SelectableLayerId]
}>()

const railLayers = [
  {
    id: 'radar' as const,
    label: '气象雷达',
    short: '雷达',
    icon: RadioTower,
    accent: '#2f8ed8',
    disk: 'radial-gradient(circle at 36% 30%, #d5f8ff, #47a9df 48%, #1161a9 100%)',
    ariaLabel: '气象雷达图层，公开降水雷达瓦片',
    title: '气象雷达 · 公开降水雷达瓦片',
  },
  {
    id: 'satellite' as const,
    label: '卫星',
    short: '卫星',
    icon: Satellite,
    accent: '#7d8a92',
    disk: 'radial-gradient(circle at 34% 30%, #ffffff, #c8d3da 42%, #72828c 72%, #3d4952 100%)',
    ariaLabel: '卫星图层，近实时卫星云图瓦片',
    title: '卫星 · 近实时云图瓦片',
  },
  {
    id: 'wind' as const,
    label: '风',
    short: '风',
    icon: Wind,
    accent: '#1aadc7',
    disk: 'radial-gradient(circle at 35% 32%, #e5fbff, #3fc1d4 46%, #137f9a 100%)',
    ariaLabel: '风场颜色场，单位m/s',
    title: '风场颜色场（m/s）',
  },
  {
    id: 'rain' as const,
    label: '雨',
    short: '雨',
    icon: CloudRain,
    accent: '#148fd1',
    disk: 'radial-gradient(circle at 40% 30%, #d7fbff, #3b9de6 44%, #0d3d91 100%)',
    ariaLabel: '降雨颜色场，单位mm/h',
    title: '降雨颜色场（mm/h）',
  },
  {
    id: 'temperature' as const,
    label: '温度',
    short: '温度',
    icon: Thermometer,
    accent: '#e95853',
    disk: 'linear-gradient(145deg, #2e2485, #1c7ad1 34%, #edf2c2 52%, #f58029 72%, #9e1a29)',
    ariaLabel: '温度冷暖色场，单位°C，低温冷色，高温暖色',
    title: '温度冷暖色场（°C）',
  },
  {
    id: 'clouds' as const,
    label: '云',
    short: '云',
    icon: Cloudy,
    accent: '#9aa6ad',
    disk: 'radial-gradient(circle at 36% 28%, #ffffff, #d8dee1 48%, #8f9ea8 100%)',
    ariaLabel: '云量颜色场，单位%',
    title: '云量颜色场（%）',
  },
  {
    id: 'pressure' as const,
    label: '气压',
    short: '气压',
    icon: Gauge,
    accent: '#d08b36',
    disk: 'linear-gradient(145deg, #382e7a, #1a6bb3 34%, #3da88a 52%, #e6b847 74%, #b8383d)',
    ariaLabel: '气压颜色场，单位hPa，可配合等压线',
    title: '气压颜色场（hPa）',
  },
  {
    id: 'waves' as const,
    label: '海浪',
    short: '浪',
    icon: Waves,
    accent: '#277fbd',
    disk: 'radial-gradient(circle at 35% 30%, #e7fbff, #5db8df 44%, #2255a4 74%, #5a2f90 100%)',
    ariaLabel: '波浪图层，公开海浪预报',
    title: '波浪 · 公开海浪预报',
  },
]

</script>

<template>
  <nav class="layer-rail-control floating-surface" aria-label="天气图层">
    <button
      v-for="layer in railLayers"
      :key="layer.id"
      class="layer-button"
      :class="{ active: layer.id === props.activeLayer }"
      type="button"
      :aria-label="layer.ariaLabel"
      :aria-pressed="layer.id === props.activeLayer"
      :title="layer.title"
      @click="emit('select-layer', layer.id)"
    >
      <span class="layer-label">{{ layer.label }}</span>
      <span class="icon-disk" :style="{ background: layer.disk }">
        <component :is="layer.icon" :size="22" :stroke-width="1.55" aria-hidden="true" />
      </span>
    </button>

  </nav>
</template>

<style scoped>
.layer-rail-control {
  display: grid;
  width: 142px;
  justify-items: end;
  gap: 7px;
  border: 0;
  border-radius: 0;
  padding: 0 10px 0 0;
  background: transparent;
  box-shadow: none;
  backdrop-filter: none;
}

.layer-button {
  position: relative;
  display: inline-grid;
  grid-template-columns: minmax(0, auto) 42px;
  min-width: 0;
  min-height: 42px;
  align-items: center;
  justify-items: end;
  gap: 7px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: white;
  transition:
    opacity 160ms ease,
    transform 160ms ease,
    box-shadow 160ms ease;
}

.layer-label {
  max-width: 84px;
  overflow: hidden;
  border-radius: 999px;
  padding: 5px 9px;
  background: rgba(30, 37, 45, 0.72);
  box-shadow: 0 5px 12px rgba(16, 24, 32, 0.15);
  font-size: 11px;
  font-weight: 800;
  line-height: 1.05;
  text-overflow: ellipsis;
  white-space: nowrap;
  backdrop-filter: blur(8px);
}

.icon-disk {
  position: relative;
  display: grid;
  width: 42px;
  height: 42px;
  place-items: center;
  border: 2px solid rgba(255, 255, 255, 0.92);
  border-radius: 50%;
  box-shadow:
    0 7px 16px rgba(24, 38, 52, 0.22),
    inset 0 0 0 1px rgba(255, 255, 255, 0.28);
  color: white;
  text-shadow: 0 1px 3px rgba(12, 20, 30, 0.25);
  transition:
    border-color 160ms ease,
    box-shadow 160ms ease,
    transform 160ms ease;
}

.layer-button:hover:not(:disabled) {
  transform: translateX(-3px);
}

.layer-button:hover:not(:disabled) .icon-disk {
  box-shadow:
    0 10px 20px rgba(24, 38, 52, 0.28),
    0 0 0 3px rgba(255, 255, 255, 0.68);
  transform: scale(1.04);
}

.layer-button.active .layer-label {
  background: rgba(216, 67, 63, 0.9);
  box-shadow: 0 7px 16px rgba(120, 22, 20, 0.24);
}

.layer-button.active .icon-disk {
  border-color: #fff;
  box-shadow:
    0 9px 20px rgba(120, 22, 20, 0.25),
    0 0 0 4px rgba(216, 67, 63, 0.42),
    0 0 0 7px rgba(255, 255, 255, 0.72);
}

@media (max-width: 1200px) {
  .layer-rail-control {
    width: auto !important;
    grid-auto-flow: column;
    grid-auto-columns: auto;
    max-width: calc(100vw - 20px);
    overflow-x: auto;
    padding: 5px;
  }
}
</style>
