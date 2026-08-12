<script setup lang="ts">
import { computed, ref } from 'vue'
import { LocateFixed, MapPin, Menu, Search, SlidersHorizontal, X } from '@lucide/vue'
import type { Region } from '../../types/weather'

const props = defineProps<{
  regions: Region[]
  selectedRegion: Region | null
}>()

const emit = defineEmits<{
  'select-region': [region: Region]
}>()

const query = ref('')
const isOpen = ref(false)

const normalizedQuery = computed(() => query.value.trim().toLowerCase())

const visibleRegions = computed(() => {
  const source = normalizedQuery.value
    ? props.regions.filter((region) => {
        const haystack = `${region.name} ${region.province ?? ''} ${region.country} ${region.regionKey}`.toLowerCase()
        return haystack.includes(normalizedQuery.value)
      })
    : props.selectedRegion
      ? [props.selectedRegion, ...props.regions.filter((region) => region.regionKey !== props.selectedRegion?.regionKey)]
      : props.regions

  return source.slice(0, 7)
})

const selectedLabel = computed(() => {
  if (!props.selectedRegion) return '搜索城市或区域'
  return [props.selectedRegion.name, props.selectedRegion.province, props.selectedRegion.country].filter(Boolean).join(' · ')
})

function chooseRegion(region: Region) {
  query.value = region.name
  isOpen.value = false
  emit('select-region', region)
}

function clearSearch() {
  query.value = ''
  isOpen.value = true
}

function formatCoordinates(region: Region): string {
  return `${region.lat.toFixed(2)}, ${region.lon.toFixed(2)}`
}
</script>

<template>
  <section class="search-control floating-surface" aria-label="地点搜索">
    <button class="menu-button" type="button" aria-label="打开菜单" title="菜单">
      <Menu :size="21" :stroke-width="1.7" />
    </button>

    <div class="brand-mark" aria-hidden="true">气象</div>

    <div class="search-box search-glow-shell">
      <span class="search-glow-aura" aria-hidden="true" />
      <span class="search-glow-white" aria-hidden="true" />
      <span class="search-glow-ring" aria-hidden="true" />
      <span class="search-glow-depth" aria-hidden="true" />
      <Search class="search-icon" :size="18" :stroke-width="1.6" aria-hidden="true" />
      <input
        v-model="query"
        class="search-glow-input"
        type="search"
        autocomplete="off"
        spellcheck="false"
        :placeholder="selectedLabel"
        aria-label="搜索地点"
        @focus="isOpen = true"
        @keydown.esc="isOpen = false"
      >
      <button
        v-if="query"
        class="clear-button"
        type="button"
        aria-label="清空搜索"
        title="清空"
        @click="clearSearch"
      >
        <X :size="16" :stroke-width="1.7" />
      </button>
      <button class="search-filter-button" type="button" aria-label="搜索筛选" title="筛选">
        <SlidersHorizontal :size="16" :stroke-width="1.7" />
      </button>
    </div>

    <div v-if="isOpen" class="results-panel floating-surface" role="listbox" aria-label="搜索结果">
      <button
        v-for="region in visibleRegions"
        :key="region.regionKey"
        class="result-row search-result-card"
        :class="{ active: region.regionKey === selectedRegion?.regionKey }"
        type="button"
        role="option"
        :aria-selected="region.regionKey === selectedRegion?.regionKey"
        @mousedown.prevent="chooseRegion(region)"
      >
        <span class="result-icon">
          <MapPin :size="17" :stroke-width="1.6" />
        </span>
        <span class="result-main">
          <strong>{{ region.name }}</strong>
          <small>{{ region.province || region.country }} · {{ formatCoordinates(region) }}</small>
        </span>
        <LocateFixed v-if="region.regionKey === selectedRegion?.regionKey" :size="16" :stroke-width="1.7" />
      </button>

      <div v-if="!visibleRegions.length" class="empty-state">
        没有匹配的本地区域
      </div>
    </div>
  </section>
</template>

<style scoped>
.search-control {
  display: grid;
  grid-template-columns: 42px 43px minmax(190px, 332px);
  align-items: center;
  gap: 6px;
  width: min(508px, calc(100vw - 32px));
  border-radius: 9px;
  padding: 4px;
}

.menu-button,
.clear-button,
.search-filter-button {
  display: grid;
  place-items: center;
  border: 0;
  border-radius: 8px;
  background: #f4f6f8;
  color: var(--app-text);
  box-shadow:
    inset 0 0 0 1px rgba(49, 72, 92, 0.08),
    0 2px 0 rgba(49, 72, 92, 0.14);
  transition:
    background 160ms ease,
    color 160ms ease,
    box-shadow 160ms ease,
    transform 120ms ease;
}

.menu-button {
  width: 42px;
  height: 42px;
}

.menu-button:hover,
.clear-button:hover,
.search-filter-button:hover {
  background: var(--app-accent-soft);
  color: var(--app-accent);
  transform: translateY(-1px);
}

.menu-button:active,
.clear-button:active,
.search-filter-button:active {
  box-shadow: inset 0 0 0 1px rgba(49, 72, 92, 0.1);
  transform: translateY(1px);
}

.brand-mark {
  display: grid;
  width: 43px;
  height: 42px;
  place-items: center;
  border-radius: 8px;
  background: linear-gradient(180deg, #e95853, #d8433f);
  color: white;
  font-size: 13px;
  font-weight: 750;
  letter-spacing: 0;
  box-shadow: inset 0 -1px 0 rgba(88, 9, 7, 0.18);
}

.search-box {
  position: relative;
  display: flex;
  align-items: center;
  min-width: 0;
  isolation: isolate;
}

.search-glow-aura,
.search-glow-white,
.search-glow-ring,
.search-glow-depth {
  position: absolute;
  z-index: -1;
  overflow: hidden;
  border-radius: 12px;
  pointer-events: none;
}

.search-glow-aura {
  inset: -20px;
  opacity: 0.34;
  background: conic-gradient(
    from 60deg,
    rgba(0, 0, 0, 0),
    #402fb5 8%,
    rgba(0, 0, 0, 0) 38%,
    rgba(0, 0, 0, 0) 52%,
    #cf30aa 64%,
    rgba(0, 0, 0, 0) 88%
  );
  filter: blur(22px);
  transition:
    opacity 220ms ease,
    transform 650ms ease;
}

.search-glow-white,
.search-glow-ring,
.search-glow-depth {
  inset: -2px;
}

.search-glow-white::before,
.search-glow-ring::before,
.search-glow-depth::before {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 620px;
  height: 620px;
  transform: translate(-50%, -50%) rotate(80deg);
  background-repeat: no-repeat;
  content: "";
  transition: transform 650ms ease;
}

.search-glow-white {
  opacity: 0.85;
  filter: blur(2px);
}

.search-glow-white::before {
  background-image: conic-gradient(
    rgba(0, 0, 0, 0) 0%,
    #ffffff 7%,
    rgba(0, 0, 0, 0) 14%,
    rgba(0, 0, 0, 0) 52%,
    #f0b3dd 62%,
    rgba(0, 0, 0, 0) 70%
  );
}

.search-glow-ring {
  filter: blur(0.5px);
}

.search-glow-ring::before {
  background-image: conic-gradient(
    #12131a,
    #7a68ff 7%,
    #12131a 16%,
    #12131a 50%,
    #cf30aa 62%,
    #12131a 68%
  );
}

.search-glow-depth {
  inset: -4px;
  opacity: 0.74;
  filter: blur(3px);
}

.search-glow-depth::before {
  background-image: conic-gradient(
    rgba(0, 0, 0, 0),
    #18116a 8%,
    rgba(0, 0, 0, 0) 18%,
    rgba(0, 0, 0, 0) 54%,
    #6e1b60 66%,
    rgba(0, 0, 0, 0) 78%
  );
}

.search-icon {
  position: absolute;
  left: 16px;
  z-index: 2;
  color: rgba(235, 238, 245, 0.78);
  pointer-events: none;
}

.search-glow-input {
  width: 100%;
  min-width: 0;
  height: 44px;
  border: 0;
  border-radius: 10px;
  padding: 0 78px 0 44px;
  background: #010201;
  color: #f7f8fb;
  outline: none;
  box-shadow:
    inset 0 0 0 1px rgba(255, 255, 255, 0.06),
    0 2px 6px rgba(12, 18, 28, 0.22);
  font-size: 14px;
}

.search-glow-input:focus {
  box-shadow:
    inset 0 0 0 1px rgba(255, 255, 255, 0.12),
    0 0 0 1px rgba(207, 48, 170, 0.18),
    0 2px 8px rgba(12, 18, 28, 0.26);
}

.search-glow-shell:hover .search-glow-aura,
.search-glow-shell:focus-within .search-glow-aura {
  opacity: 0.48;
  transform: rotate(180deg);
}

.search-glow-shell:hover .search-glow-white::before,
.search-glow-shell:focus-within .search-glow-white::before {
  transform: translate(-50%, -50%) rotate(260deg);
}

.search-glow-shell:hover .search-glow-ring::before,
.search-glow-shell:focus-within .search-glow-ring::before {
  transform: translate(-50%, -50%) rotate(250deg);
}

.search-glow-shell:hover .search-glow-depth::before,
.search-glow-shell:focus-within .search-glow-depth::before {
  transform: translate(-50%, -50%) rotate(262deg);
}

.search-glow-input::placeholder {
  color: rgba(207, 203, 213, 0.78);
}

.clear-button {
  position: absolute;
  right: 42px;
  z-index: 3;
  width: 28px;
  height: 28px;
  background: rgba(255, 255, 255, 0.09);
  color: rgba(247, 248, 251, 0.86);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08);
}

.search-filter-button {
  position: absolute;
  right: 5px;
  z-index: 2;
  width: 34px;
  height: 34px;
  border-radius: 9px;
  background: linear-gradient(180deg, #17142a, #050506 58%, #1d1b4b);
  color: rgba(247, 248, 251, 0.9);
  box-shadow:
    inset 0 0 0 1px rgba(255, 255, 255, 0.08),
    0 0 0 1px rgba(207, 48, 170, 0.16);
}

.clear-button:hover,
.search-filter-button:hover {
  background: linear-gradient(180deg, #211d3f, #09090b 58%, #2a2866);
  color: #ffffff;
}

.results-panel {
  position: absolute;
  top: calc(100% + 7px);
  left: 0;
  width: min(438px, calc(100vw - 32px));
  max-height: min(340px, calc(100svh - 86px));
  overflow: auto;
  border-radius: 9px;
  padding: 6px;
}

.result-row {
  position: relative;
  display: grid;
  grid-template-columns: 30px minmax(0, 1fr) 20px;
  align-items: center;
  gap: 8px;
  width: 100%;
  overflow: hidden;
  border: 0;
  min-height: 44px;
  border-radius: 14px;
  padding: 7px 8px;
  background: transparent;
  color: var(--app-text);
  text-align: left;
  transition:
    background 180ms ease,
    box-shadow 180ms ease,
    transform 180ms ease;
}

.result-row::before,
.result-row::after {
  position: absolute;
  pointer-events: none;
  content: "";
  transition:
    opacity 220ms ease,
    transform 220ms ease;
}

.result-row::before {
  inset: 0;
  opacity: 0;
  background: radial-gradient(circle at 100% 107%, rgba(255, 137, 204, 0.18) 0%, rgba(156, 184, 236, 0.14) 32%, rgba(0, 255, 238, 0.08) 60%, rgba(98, 194, 254, 0.12) 100%);
}

.result-row::after {
  left: -34px;
  bottom: -34px;
  width: 68px;
  height: 68px;
  opacity: 0;
  border-top: 1px solid rgba(255, 255, 255, 0.78);
  border-right: 1px solid rgba(255, 255, 255, 0.64);
  border-radius: 42% 16% 44% 0 / 44% 16% 42% 0;
  background: radial-gradient(circle at 30% 107%, rgba(253, 244, 151, 0.34), rgba(255, 83, 212, 0.16) 58%, rgba(98, 194, 254, 0.22) 92%);
  box-shadow: -7px 7px 20px rgba(100, 100, 111, 0.16);
  transform: translate(-12px, 12px);
}

.result-row:hover,
.result-row.active {
  background: var(--app-accent-soft);
  box-shadow: 0 8px 18px rgba(55, 78, 100, 0.1);
  transform: scale(1.015);
}

.result-row:hover::before,
.result-row.active::before,
.result-row:hover::after,
.result-row.active::after {
  opacity: 1;
  transform: translate(0, 0);
}

.result-icon {
  display: grid;
  width: 30px;
  height: 30px;
  place-items: center;
  border-radius: 8px;
  background: var(--app-accent-soft);
  color: #b72c29;
}

.result-main {
  position: relative;
  min-width: 0;
}

.result-main strong,
.result-main small {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.result-main strong {
  font-size: 13px;
  font-weight: 750;
}

.result-main small {
  margin-top: 2px;
  color: var(--app-muted);
  font-size: 11px;
}

.empty-state {
  padding: 14px 12px;
  color: var(--app-muted);
  font-size: 13px;
}

@media (max-width: 1200px) {
  .search-control {
    grid-template-columns: 40px 42px minmax(0, 1fr);
    width: auto !important;
  }

  .results-panel {
    width: calc(100vw - 20px);
    max-height: min(286px, calc(100svh - 360px));
  }
}
</style>
