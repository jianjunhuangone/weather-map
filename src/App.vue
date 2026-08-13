<script setup lang="ts">
import { computed, onMounted } from 'vue'
import WeatherMap from './components/map/WeatherMap.vue'
import SearchControl from './components/search/SearchControl.vue'
import LayerRail from './components/layers/LayerRail.vue'
import LayerSettingsPanel from './components/layer-settings/LayerSettingsPanel.vue'
import TimelineControl from './components/timeline/TimelineControl.vue'
import LegendPanel from './components/legend/LegendPanel.vue'
import WeatherPicker from './components/picker/WeatherPicker.vue'
import WeatherPopup from './components/popup/WeatherPopup.vue'
import BottomWeatherDetail from './components/popup/BottomWeatherDetail.vue'
import { useSettingsStore } from './stores/settingsStore'
import { useWeatherStore } from './stores/weatherStore'

const settings = useSettingsStore()
const weather = useWeatherStore()
const mapGrid = computed(() => (settings.activeGridLayer ? weather.currentGrid : null))
const rasterOverlay = computed(() =>
  settings.activeRasterLayer ? (weather.rasterOverlays[settings.activeRasterLayer] ?? null) : null,
)

const mapStatus = computed(() => {
  if (weather.loading) return '\u6b63\u5728\u52a0\u8f7d\u5929\u6c14\u56fe\u5c42'
  if (weather.error) return weather.error
  return `${settings.activeLayerLabel} \u00b7 ${settings.resolvedModel.toUpperCase()} \u00b7 ${settings.activeLevelLabel}`
})

const inspectionPoint = computed(() => {
  if (weather.sample) return { lon: weather.sample.lon, lat: weather.sample.lat }
  if (weather.pointDetail) return { lon: weather.pointDetail.lon, lat: weather.pointDetail.lat }
  if (weather.popup) return { lon: weather.popup.lon, lat: weather.popup.lat }
  return null
})

onMounted(() => {
  void weather.bootstrap()
})
</script>

<template>
  <main class="app-shell" aria-label="全球气象地图">
    <WeatherMap
      :active-layer="settings.resolvedActiveLayer"
      :grid="mapGrid"
      :raster-overlay="rasterOverlay"
      :opacity="settings.activeOpacity"
      :performance-level="settings.resolvedPerformanceLevel"
      :particles-enabled="settings.particlesEnabled"
      :isolines-enabled="settings.isolinesEnabled"
      :map-target="weather.mapTarget"
      :inspection-point="inspectionPoint"
      @map-click="weather.inspectPoint"
      @map-move="weather.resolveMapCenter"
      @inspection-anchor="weather.setInspectionAnchor"
    />

    <SearchControl
      class="search-zone"
      :regions="weather.regions"
      :selected-region="weather.region"
      @select-region="weather.selectRegion"
    />

    <LayerRail
      class="layer-rail"
      :active-layer="settings.resolvedActiveLayer"
      @select-layer="settings.setActiveLayer"
    />

    <LayerSettingsPanel
      class="settings-panel"
      :active-layer="settings.resolvedActiveLayer"
      :model="settings.resolvedModel"
      :level="settings.resolvedLevel"
      :opacity="settings.activeOpacity"
      :performance-level="settings.resolvedPerformanceLevel"
      :particles-enabled="settings.particlesEnabled"
      :isolines-enabled="settings.isolinesEnabled"
      @update:model="settings.setModel"
      @update:level="settings.setLevel"
      @update:opacity="settings.setActiveOpacity"
      @update:performance-level="settings.setPerformanceLevel"
      @update:particles-enabled="settings.setParticlesEnabled"
      @update:isolines-enabled="settings.setIsolinesEnabled"
    />

    <LegendPanel
      class="legend-panel"
      :layer="settings.resolvedActiveLayer"
      :sample="weather.sample"
    />

    <WeatherPicker
      v-if="settings.activeGridLayer && weather.sample"
      class="weather-picker"
      :sample="weather.sample"
      :anchor="weather.sampleAnchor ?? undefined"
      @close="weather.closeInspection"
    />

    <WeatherPopup
      v-if="weather.popup"
      class="weather-popup"
      :point="weather.popup"
      :anchor="weather.sampleAnchor ?? undefined"
      @close="weather.closePopup"
    />

    <BottomWeatherDetail
      v-if="weather.pointDetail"
      class="bottom-weather-detail"
      :point="weather.pointDetail"
      @close="weather.closePointDetail"
    />

    <TimelineControl
      v-if="settings.activeGridLayer"
      class="timeline-control"
      :frames="weather.timeline.frames"
      :active-time="weather.forecastTime"
      :is-playing="weather.isPlaying"
      :speed="weather.playbackSpeed"
      @select-time="weather.setForecastTime"
      @toggle-play="weather.togglePlayback"
      @update:speed="weather.setPlaybackSpeed"
    />

    <div class="status-chip" role="status" aria-live="polite">
      {{ mapStatus }}
    </div>
  </main>
</template>
