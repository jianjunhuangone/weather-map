<script setup lang="ts">
import { computed } from 'vue'
import { Cloud, CloudRain, Gauge, Navigation, Thermometer, Wind, X } from '@lucide/vue'
import type { PointWeather } from '../../types/weather'

const props = defineProps<{
  point: PointWeather
  anchor?: { x: number; y: number }
}>()

const emit = defineEmits<{
  close: []
}>()

const observedLabel = computed(() => {
  const date = new Date(props.point.observedAt)
  if (Number.isNaN(date.getTime())) return '最新'
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
})

const anchorStyle = computed(() => {
  if (!props.anchor) return undefined

  const viewportWidth = typeof window === 'undefined' ? 390 : window.innerWidth
  const viewportHeight = typeof window === 'undefined' ? 844 : window.innerHeight
  const isNarrow = viewportWidth <= 1200
  const width = isNarrow ? Math.min(286, viewportWidth - 20) : 286
  const height = isNarrow ? 218 : 286
  const bottomSafe = isNarrow ? 252 : 154
  const rightSafe = viewportWidth <= 520 ? 58 : 12
  const minY = isNarrow ? Math.min(374, Math.max(268, viewportHeight - 480)) : 76
  const maxY = viewportHeight - height - bottomSafe
  const x = isNarrow
    ? clamp(props.anchor.x - width / 2, 10, viewportWidth - width - rightSafe)
    : clamp(props.anchor.x + 18, 12, viewportWidth - width - 12)
  const y = clamp(props.anchor.y + (isNarrow ? 18 : -18), minY, maxY)

  return {
    left: `${x}px`,
    top: `${y}px`,
    transform: 'none',
  }
})

const rows = computed(() => [
  { label: '风速', value: `${props.point.windSpeed.toFixed(1)} m/s ${windDirectionLabel(props.point.windDirection)}`, icon: Wind },
  { label: '气压', value: `${Math.round(props.point.pressure)} hPa`, icon: Gauge },
  { label: '降雨', value: `${props.point.rain.toFixed(1)} mm/h`, icon: CloudRain },
  { label: '云量', value: `${Math.round(props.point.clouds)}%`, icon: Cloud },
  { label: '湿度', value: `${Math.round(props.point.humidity)}%`, icon: Navigation },
])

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

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max))
}
</script>

<template>
  <article class="popup-control floating-surface" :style="anchorStyle" aria-label="天气详情">
    <button class="close-button" type="button" aria-label="关闭天气详情" title="关闭" @click="emit('close')">
      <X :size="15" :stroke-width="1.8" />
      <span>关闭</span>
    </button>

    <header>
      <span class="place">{{ point.name }}</span>
      <span class="coords">{{ point.lat.toFixed(2) }}, {{ point.lon.toFixed(2) }}</span>
    </header>

    <div class="temperature">
      <Thermometer :size="25" :stroke-width="1.6" />
      <strong>{{ Math.round(point.temperature) }}&deg;C</strong>
      <span>{{ observedLabel }}</span>
    </div>

    <dl>
      <div v-for="row in rows" :key="row.label" class="metric-row">
        <dt>
          <component :is="row.icon" :size="16" :stroke-width="1.6" />
          <span>{{ row.label }}</span>
        </dt>
        <dd>{{ row.value }}</dd>
      </div>
    </dl>
  </article>
</template>

<style scoped>
.popup-control {
  position: absolute;
  width: min(286px, calc(100vw - 20px));
  border-radius: 10px;
  padding: 13px;
}

.close-button {
  position: absolute;
  top: 8px;
  right: 8px;
  display: inline-grid;
  grid-auto-flow: column;
  align-items: center;
  gap: 3px;
  height: 28px;
  border: 0;
  border-radius: 8px;
  padding: 0 7px;
  background: rgba(49, 72, 92, 0.075);
  color: var(--app-text);
  font-size: 12px;
  font-weight: 700;
}

.close-button:hover {
  background: rgba(216, 67, 63, 0.12);
  color: var(--app-accent);
}

header {
  display: grid;
  gap: 3px;
  padding-right: 58px;
}

.place {
  overflow: hidden;
  color: var(--app-text);
  font-size: 15px;
  font-weight: 750;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.coords {
  color: var(--app-muted);
  font-size: 11px;
}

.temperature {
  display: grid;
  grid-template-columns: 30px auto 1fr;
  align-items: end;
  gap: 8px;
  margin: 12px 0;
  color: #d8433f;
}

.temperature strong {
  color: var(--app-text);
  font-size: 34px;
  font-weight: 800;
  line-height: 0.95;
}

.temperature span {
  align-self: center;
  color: var(--app-muted);
  font-size: 11px;
}

dl {
  display: grid;
  gap: 6px;
  margin: 0;
}

.metric-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 12px;
  align-items: center;
  border-radius: 8px;
  padding: 8px;
  background: rgba(49, 72, 92, 0.065);
}

dt {
  display: flex;
  align-items: center;
  min-width: 0;
  gap: 7px;
  color: rgba(42, 55, 69, 0.72);
  font-size: 12px;
}

dd {
  margin: 0;
  color: var(--app-text);
  font-size: 12px;
  font-weight: 750;
  font-variant-numeric: tabular-nums;
}

@media (max-width: 1200px) {
  .popup-control {
    width: min(286px, calc(100vw - 20px));
    border-radius: 9px;
    padding: 9px;
    max-height: 218px;
    overflow: auto;
  }

  .temperature {
    grid-template-columns: 24px auto 1fr;
    gap: 6px;
    margin: 6px 0;
  }

  .temperature strong {
    font-size: 24px;
  }

  .temperature span {
    font-size: 10px;
  }

  dl {
    grid-template-columns: 1fr;
    gap: 3px;
  }

  .metric-row {
    grid-template-columns: minmax(0, 54px) minmax(0, 1fr);
    gap: 6px;
    padding: 3px 6px;
  }

  dt,
  dd {
    font-size: 10.5px;
  }

  dt {
    gap: 4px;
  }

  dt svg {
    width: 13px;
    height: 13px;
  }
}
</style>
