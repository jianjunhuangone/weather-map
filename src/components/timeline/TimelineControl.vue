<script setup lang="ts">
import { computed } from 'vue'
import { Pause, Play, SkipBack, SkipForward } from '@lucide/vue'

type PlaybackSpeed = 'slow' | 'normal' | 'fast'

const props = defineProps<{
  frames: string[]
  activeTime: string
  isPlaying: boolean
  speed: PlaybackSpeed
}>()

const emit = defineEmits<{
  'select-time': [time: string]
  'toggle-play': []
  'update:speed': [speed: PlaybackSpeed]
}>()

const activeIndex = computed(() => {
  const index = props.frames.indexOf(props.activeTime)
  return index >= 0 ? index : 0
})

const sliderMax = computed(() => Math.max(0, props.frames.length - 1))
const progress = computed(() => (sliderMax.value === 0 ? 0 : (activeIndex.value / sliderMax.value) * 100))

const activeLabel = computed(() => formatDateTime(props.frames[activeIndex.value] ?? props.activeTime))
const frameStatusLabel = computed(() => `${props.frames.length}个离散小时帧`)

const dayMarkers = computed(() => {
  const markers: Array<{ key: string; label: string; position: number }> = []
  let lastKey = ''

  props.frames.forEach((frame, index) => {
    const date = new Date(frame)
    if (Number.isNaN(date.getTime())) return

    const key = date.toISOString().slice(0, 10)
    if (key === lastKey) return

    lastKey = key
    markers.push({
      key,
      label: formatDay(frame),
      position: sliderMax.value === 0 ? 0 : (index / sliderMax.value) * 100,
    })
  })

  return markers
})

const hourTicks = computed(() => {
  if (props.frames.length <= 1) return []
  const stride = props.frames.length > 32 ? 4 : props.frames.length > 18 ? 3 : 2

  return props.frames
    .map((frame, index) => ({ frame, index }))
    .filter(({ index }) => index === 0 || index === sliderMax.value || index % stride === 0)
    .map(({ frame, index }) => ({
      key: `${frame}-${index}`,
      label: formatHour(frame),
      position: (index / sliderMax.value) * 100,
    }))
})

function selectIndex(index: number) {
  const frame = props.frames[Math.min(sliderMax.value, Math.max(0, index))]
  if (frame) emit('select-time', frame)
}

function handleSlider(event: Event) {
  selectIndex(Number((event.target as HTMLInputElement).value))
}

function step(delta: number) {
  selectIndex(activeIndex.value + delta)
}

function formatDateTime(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '无时间帧'
  return new Intl.DateTimeFormat('zh-CN', {
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function formatDay(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const weekday = new Intl.DateTimeFormat('zh-CN', { weekday: 'short' }).format(date)
  return `${date.getMonth() + 1}/${date.getDate()} ${weekday}`
}

function formatHour(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('zh-CN', { hour: '2-digit' }).format(date)
}

function speedLabel(value: PlaybackSpeed): string {
  if (value === 'slow') return '慢'
  if (value === 'fast') return '快'
  return '正常'
}
</script>

<template>
  <section class="timeline-shell" aria-label="预报时间轴">
    <div class="timeline-surface floating-surface">
      <div class="playback-controls">
        <button class="icon-button" type="button" aria-label="上一帧" title="上一帧" @click="step(-1)">
          <SkipBack :size="18" :stroke-width="1.6" />
        </button>
        <button class="play-button" type="button" :aria-label="isPlaying ? '暂停播放' : '播放预报'" :title="isPlaying ? '暂停' : '播放'" @click="emit('toggle-play')">
          <Pause v-if="isPlaying" :size="21" :stroke-width="1.7" />
          <Play v-else :size="21" :stroke-width="1.7" />
        </button>
        <button class="icon-button" type="button" aria-label="下一帧" title="下一帧" @click="step(1)">
          <SkipForward :size="18" :stroke-width="1.6" />
        </button>
      </div>

      <div class="timeline-main">
        <div class="time-bubble" :style="{ left: `${progress}%` }">
          {{ activeLabel }}
        </div>

        <div class="day-row" aria-hidden="true">
          <span
            v-for="marker in dayMarkers"
            :key="marker.key"
            class="day-marker"
            :style="{ left: `${marker.position}%` }"
          >
            {{ marker.label }}
          </span>
        </div>

        <div class="track-wrap">
          <div class="track-fill" :style="{ width: `${progress}%` }" />
          <span class="track-thumb" :style="{ left: `${progress}%` }" aria-hidden="true" />
          <input
            class="timeline-range"
            type="range"
            min="0"
            :max="sliderMax"
            step="1"
            :value="activeIndex"
            aria-label="预报时间帧"
            @input="handleSlider"
          >
        </div>

        <div class="hour-row" aria-hidden="true">
          <span
            v-for="tick in hourTicks"
            :key="tick.key"
            class="hour-marker"
            :style="{ left: `${tick.position}%` }"
          >
            {{ tick.label }}
          </span>
        </div>
        <div class="frame-status" aria-live="polite">{{ frameStatusLabel }}</div>
      </div>

      <div class="speed-controls" aria-label="播放速度">
        <button
          v-for="option in (['slow', 'normal', 'fast'] as const)"
          :key="option"
          type="button"
          :class="{ active: option === speed }"
          :aria-label="`播放速度：${speedLabel(option)}`"
          :aria-pressed="option === speed"
          :title="`播放速度：${speedLabel(option)}`"
          @click="emit('update:speed', option)"
        >
          {{ speedLabel(option) }}
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.timeline-shell {
  padding: 0 14px 12px;
}

.timeline-surface {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: end;
  gap: 15px;
  min-height: 94px;
  position: relative;
  overflow: hidden;
  isolation: isolate;
  border-radius: 10px;
  padding: 10px 13px 11px;
}

.timeline-surface::before {
  position: absolute;
  inset: 0;
  z-index: -1;
  border-radius: inherit;
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.98), rgba(244, 248, 251, 0.92)),
    radial-gradient(circle at 10% 100%, rgba(216, 67, 63, 0.08), transparent 34%);
  content: "";
  pointer-events: none;
}

.playback-controls,
.speed-controls {
  display: flex;
  align-items: center;
  gap: 7px;
}

.play-button {
  display: grid;
  width: 44px;
  height: 44px;
  place-items: center;
  border: 0;
  border-radius: 50%;
  background: linear-gradient(180deg, #e95853, #d8433f);
  color: white;
  box-shadow: 0 8px 18px rgba(120, 22, 20, 0.3);
  transition:
    transform 160ms ease,
    box-shadow 160ms ease;
}

.play-button:hover {
  transform: translateY(-1px);
  box-shadow: 0 10px 20px rgba(120, 22, 20, 0.32);
}

.play-button:active {
  box-shadow: 0 3px 9px rgba(120, 22, 20, 0.24);
  transform: translateY(1px);
}

.timeline-main {
  position: relative;
  min-width: 0;
  padding-top: 32px;
}

.time-bubble {
  position: absolute;
  top: 0;
  max-width: min(220px, 42vw);
  transform: translateX(-50%);
  border: 1px solid var(--app-border);
  border-radius: 8px;
  padding: 5px 9px;
  background: rgba(255, 255, 255, 0.96);
  color: #20242b;
  font-size: 12px;
  font-weight: 800;
  line-height: 1.1;
  white-space: nowrap;
  box-shadow: var(--app-shadow-soft);
}

.time-bubble::after {
  position: absolute;
  left: 50%;
  bottom: -5px;
  width: 9px;
  height: 9px;
  transform: translateX(-50%) rotate(45deg);
  background: rgba(255, 255, 255, 0.96);
  content: "";
}

.day-row {
  position: relative;
  height: 20px;
  margin-bottom: 3px;
}

.day-marker,
.hour-marker {
  position: absolute;
  transform: translateX(-50%);
  white-space: nowrap;
}

.day-marker {
  color: rgba(31, 41, 51, 0.72);
  font-size: 12px;
  font-weight: 800;
}

.track-wrap {
  position: relative;
  height: 24px;
}

.track-wrap::before {
  position: absolute;
  top: 10px;
  right: 0;
  left: 0;
  height: 6px;
  border-radius: 999px;
  background:
    repeating-linear-gradient(
      90deg,
      rgba(49, 72, 92, 0.34) 0 2px,
      transparent 2px 16px
    ),
    rgba(49, 72, 92, 0.14);
  content: "";
}

.track-fill {
  position: absolute;
  top: 10px;
  left: 0;
  height: 6px;
  border-radius: 999px;
  background: #d8433f;
}

.track-thumb {
  position: absolute;
  top: 5px;
  width: 16px;
  height: 16px;
  transform: translateX(-50%);
  border: 3px solid #ffffff;
  border-radius: 50%;
  background: #d8433f;
  box-shadow: 0 0 0 2px rgba(216, 67, 63, 0.25);
}

.timeline-range {
  position: absolute;
  top: -10px;
  right: 0;
  bottom: -10px;
  left: 0;
  width: 100%;
  opacity: 0;
  cursor: pointer;
}

.hour-row {
  position: relative;
  height: 14px;
  margin-top: 1px;
}

.frame-status {
  width: fit-content;
  max-width: 100%;
  overflow: hidden;
  border-radius: 999px;
  padding: 2px 7px;
  background: rgba(49, 72, 92, 0.07);
  color: rgba(42, 55, 69, 0.6);
  font-size: 10px;
  font-weight: 800;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hour-marker {
  color: rgba(42, 55, 69, 0.55);
  font-size: 10px;
  font-variant-numeric: tabular-nums;
}

.speed-controls {
  align-self: center;
  border-radius: 9px;
  padding: 4px;
  background: rgba(49, 72, 92, 0.075);
}

.speed-controls button {
  border: 0;
  min-width: 34px;
  border-radius: 7px;
  padding: 7px 8px;
  background: transparent;
  color: rgba(42, 55, 69, 0.68);
  font-size: 11px;
  font-weight: 750;
}

.speed-controls button.active {
  background: #d8433f;
  color: white;
  box-shadow:
    0 3px 8px rgba(120, 22, 20, 0.16),
    inset 0 1px 0 rgba(255, 255, 255, 0.18);
}

@media (max-width: 1200px) {
  .timeline-shell {
    padding: 0 10px 10px;
  }

  .timeline-surface {
    grid-template-columns: auto minmax(0, 1fr);
    gap: 9px;
    min-height: 102px;
  }

  .speed-controls {
    grid-column: 1 / -1;
    justify-self: start;
  }

  .icon-button {
    display: none;
  }

  .hour-marker {
    display: none;
  }

  .frame-status {
    margin-top: 2px;
  }
}
</style>
