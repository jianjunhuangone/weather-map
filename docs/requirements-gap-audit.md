# V3.1 Requirements Gap Audit
**Version 0.1.0** · 04 Risk Cleanup · 2026-08-10

---

## AI READING INSTRUCTION

Read the P0/P1/P2 tables as the authoritative phase gap list. Evidence paths are relative to the repository root. This document is an audit artifact only; it does not authorize source implementation changes.

---

## Scope

**[SPEC]**
- Compared source requirement: `E:\浏览器下载\Windy仿制版全球气象可视化前端_需求文档_V3.1.md`.
- Compared reference image: `E:\Configuration\Temp\codex-clipboard-87dba873-6ebf-481e-b881-8dad7bc7c677.png`.
- Compared current docs: `docs/phase-plan.md`, `docs/integration-checklist.md`, `docs/weather-data-source-contract.md`, `docs/point-weather-forecast-contract.md`.
- Inspected current implementation under `src/`, `public/weather-data/`, and `vite.config.ts`.
- No `src/**` files were changed by this audit.

## P0 - Must Fix This Round

| Requirement | Current evidence | Gap | Suggested owner | Acceptance method |
|---|---|---|---|---|
| Temperature / Rain / Clouds / Pressure must be visually understandable, continuous, and close to Windy-like weather-first color fields. | V3.1 §§47-50 require continuous scalar color fields. Current ramps exist in `src/weather/core/colorRamps.ts:16-19`; adaptive local visual range exists in `src/weather/core/scalarVisualRange.ts:11-34`; shader noise/color logic exists in `src/shaders/weatherField.ts`. User feedback says color layers are still unclear; reference image shows stronger heat/rain/cloud/pressure contrast and terrain/boundary separation. | Function is present, but visual acceptance is not stable. The current global grid is only `16x9` (`src/api/providers/OpenMeteoProvider.ts:88`, `src/api/providers/OpenMeteoProvider.ts:437-438`), so scalar fields can still read as broad/blurred bands. Opacity defaults are conservative (`src/stores/settingsStore.ts:18-24`), which can reduce legibility on a light basemap. | Map interaction owner + UI fidelity owner. | Capture 1365x768, 1920x1080, and 390x844 screenshots for Temperature/Rain/Clouds/Pressure. Each layer must show distinct value-driven regions, match legend direction, keep Chinese map labels readable, and avoid flat single-color wash. |
| Pressure isolines must be visible by default with 4 hPa spacing. | 4 hPa interval is implemented: `src/weather/layers/PressureLayer.ts:88`. Isoline layer exists: `src/weather/layers/PressureLayer.ts:33-34`. Current line style is pale and thin: `line-color rgba(245,248,255,0.78)`, width `0.45` at zoom 2 (`src/weather/layers/PressureLayer.ts:143-145`). | Functional requirement is implemented, but user feedback says isobars are not obvious. On bright basemap + pressure color field, white thin lines can disappear. No line halo/dual stroke/value labels are present. | Map interaction owner. | Pressure layer default: isolines ON, 4 hPa thresholds, visible at zoom 3 and zoom 5 over East Asia. Toggle off/on must work. Visual check must show lines without needing to lower opacity manually. |
| Core weather overlay must remain globally scoped, not shrink to clicked/searched local region. | Store forces active grid to `global`: `src/stores/weatherStore.ts:21`, `src/stores/weatherStore.ts:65-66`. Open-Meteo grid coverage spans `-180..180`, `-85..85`: `src/api/providers/OpenMeteoProvider.ts:437-438`. | Coverage contract is satisfied, but current `16x9` MVP grid is too coarse for Windy-like global texture quality. This is a visual/data-quality gap rather than a routing gap. | Data integration owner + Map interaction owner. | At initial load and after searching/clicking, weather layer still covers global map. Debug/meta or screenshot evidence must show global grid bounds and no local-only clipping. |

## P1 - Should Fix Before Release Candidate If Capacity Allows

| Requirement | Current evidence | Gap | Suggested owner | Acceptance method |
|---|---|---|---|---|
| NOAA GFS / ECMWF / CMA model switching should reflect real or clearly labeled model sources. | `NoaaProvider`, `EcmwfProvider`, and `CmaProvider` all extend `OpenMeteoProvider` and emit provider name `Open-Meteo Real Forecast Grid` (`src/api/providers/NoaaProvider.ts:1-7`, `src/api/providers/EcmwfProvider.ts:1-7`, `src/api/providers/CmaProvider.ts:1-7`). `WeatherDataManager` maps model IDs to these providers (`src/api/WeatherDataManager.ts:31-35`). | UI model switch exists, but model semantics are not real NOAA/ECMWF/CMA ingestion. This is acceptable only if surfaced as MVP/public-provider fallback, not as true model support. | Data integration owner. | Switching GFS/ECMWF/CMA must either fetch real model-specific data or visibly label the source as Open-Meteo-backed MVP. Tests should assert provider/source copy. |
| Timeline should support Windy-like time animation and interpolation semantics. | Timeline UI and play speed exist: `src/components/timeline/TimelineControl.vue`; playback uses 500 ms normal delay (`src/stores/weatherStore.ts:149-159`). Open-Meteo grid chooses nearest hourly index (`src/api/providers/OpenMeteoProvider.ts:394`, `src/api/providers/OpenMeteoProvider.ts:410`, `src/api/providers/OpenMeteoProvider.ts:421`). | V3.1 §44 requires linear interpolation for wind/scalars. Current behavior is frame selection/reload, not explicit between-frame interpolation. | Map interaction owner + Data integration owner. | Dragging/playing timeline should visibly change the layer smoothly or document MVP discrete-frame behavior. Add tests/visual capture for at least two distinct frames per layer. |
| 7-day point forecast should approach Windy-like bottom Meteogram detail. | Open-Meteo requests `forecast_days=7` (`src/api/providers/OpenMeteoProvider.ts:119`) and creates 7 daily rows (`src/api/providers/OpenMeteoProvider.ts:234`). Bottom detail renders a 7-day strip (`src/components/popup/BottomWeatherDetail.vue:330-336`). | Requirement/reference image show a richer bottom Meteogram/table with hourly rows, icons, rain probability, wind, and more context. Current strip is a compact forecast, not full Meteogram parity. | UI fidelity owner + Data integration owner. | After map click, bottom detail shows 7 days, local timezone, high/low, rain signal, source label, and no overlap on mobile. Full Meteogram can be tracked as follow-up if not in this release. |
| Click weather info should appear near the clicked point and have clear close behavior. | Picker is anchored from click screen point: `src/stores/weatherStore.ts:92`, `src/App.vue:85-90`. Bottom detail renders separately: `src/App.vue:101-105`. Store sets `pointDetail` and clears legacy `popup`: `src/stores/weatherStore.ts:122-124`. | Overlay sample/picker is near click, but detailed forecast is a bottom panel rather than a small Windy-like popup near the marker. This is probably acceptable if product intentionally separates sample vs point forecast, but must be explained in UI copy. | UI fidelity owner. | Click map: picker appears near click with current layer value; detail panel appears and close button clears it; sample and point forecast source labels are distinct. |
| Performance target: responsive map and animation with release-size chunks. | Bundle splitting exists in `vite.config.ts:8-16`; render budget caps pixel ratio and particle counts (`src/weather/core/renderBudget.ts`). | Entry chunk is fixed, but MapLibre/Three remain large engine chunks and current dual MapLibre maps (`src/components/map/WeatherMap.vue:44`, `src/components/map/WeatherMap.vue:88-104`) may double tile/render work for label overlay. No FPS measurement artifact is present. | 04 performance owner + Map interaction owner. | Record FPS or frame timing on 1366x768 and mobile emulation for Wind and scalar animation. Confirm no large-entry warning and no severe stutter while panning/playing. |
| Responsive/mobile layout must not overlap core controls. | Current phase docs claim desktop/mobile usability; CSS has mobile paths across timeline/settings/map controls. | Latest reference/image and current visual requirements still need regression evidence after color/isobar changes. Layer rail, settings panel, timeline, picker, and bottom detail are dense on 390px width. | UI fidelity owner. | Mobile 390x844 screenshots for initial, layer switch, pressure settings, click detail. No hidden close buttons, unusable timeline, or covered picker. |

## P2 - Post-Release / Explicit Later Scope

| Requirement | Current evidence | Gap | Suggested owner | Acceptance method |
|---|---|---|---|---|
| Radar and Satellite layers. | `RainViewerProvider` and `NasaGibsProvider` are registered (`src/api/WeatherDataManager.ts:219-220`) but extend `UnsupportedGridProvider` (`src/api/providers/RainViewerProvider.ts:1-10`, `src/api/providers/NasaGibsProvider.ts:1-10`). | Public endpoints are documented, but runtime image-tile ingestion/rendering is not implemented. | Data integration owner + Map interaction owner. | Radar/Satellite selectable layers load public tiles/imagery, show attribution, and fail gracefully. |
| Waves, Hurricane / tropical cyclone, gusts, snow, visibility, CAPE, AQI, high-altitude fields, 3D globe. | V3.1 lists these as extensions/P2. Current type system only includes `wind`, `temperature`, `rain`, `clouds`, `pressure`. | Not implemented and not required for first release if documented as P2. | Total Control owner for roadmap. | Roadmap issue/docs list data source, rendering approach, and acceptance per layer before implementation. |
| IndexedDB metadata/cache index. | OPFS data cache exists; `CacheIndex` currently uses localStorage (`src/storage/CacheIndex.ts`). `idb` dependency has already been removed. | V3.1 tech stack mentions IndexedDB for lightweight metadata. Current localStorage index is simpler and acceptable for MVP, but not full spec. | 04 performance/dependency owner + Data integration owner. | Decide whether IndexedDB is required for release. If yes, add small metadata store and migration tests; if no, document localStorage MVP deviation. |
| Performance levels Auto / Low / Medium / High / Ultra. | Render budget is auto-capped by screen size/pixel ratio (`src/weather/core/renderBudget.ts`); UI exposes particle toggle only (`src/components/layer-settings/LayerSettingsPanel.vue:141-150`). | User-selectable performance level is not implemented. | UI fidelity owner + Map interaction owner. | Settings panel includes performance level, and particle/pixel/animation budgets change deterministically per level. |
| Weather tiles / multi-region merge. | Global Open-Meteo grid is a single MVP grid; V3.1 §§55-56 describe future multi-region/weather-tile merge. | Not implemented; current global MVP grid avoids local clipping but cannot provide high-resolution tile quality. | Data integration owner. | Tile manifest and merge worker can load adjacent weather JSON tiles without changing `WeatherDataManager` caller contract. |

## Total-Control Summary

**[SPEC]**
- Must fix this round: color-layer clarity for Temperature/Rain/Clouds/Pressure, pressure isoline visibility at 4 hPa, and global layer visual quality enough to pass screenshot acceptance.
- Should fix or explicitly document before release candidate: real-vs-Open-Meteo model semantics, timeline interpolation/discrete-frame behavior, 7-day detail parity expectations, mobile overlap regression, and performance/FPS evidence.
- Can remain P2: Radar, Satellite, Waves, Hurricane/tropical cyclone, 3D globe, IndexedDB metadata, user-selectable performance levels, and weather-tile merge.

## Changelog

**[SPEC]**
- 0.1.0: Initial V3.1 gap audit generated by 04 Risk Cleanup.

## 03 Data P1 Closure Notes

**[DATA]** 2026-08-10:

- Model source semantics: closed for RC data contract. `NoaaProvider`, `EcmwfProvider`, and `CmaProvider` remain Open-Meteo-backed MVP adapters, and `WeatherGrid.meta.provider` now explicitly says they are not official NOAA GFS / ECMWF / CMA ingestion. UI should display `meta.provider` + `meta.model`.
- Timeline semantics: partially closed in data layer. `WeatherDataManager.getTimeline()` still exposes 3-hour playback frames, while `OpenMeteoProvider.getGrid()` now linearly interpolates between adjacent Open-Meteo hourly samples for scalar values and wind `u/v` components.
- 7-day point forecast: closed for data contract. `PointWeather.dailyForecast`, `forecastDays`, and `hourlyTrend` include local-time Open-Meteo daily high/low, precipitation probability/amount, weather labels, and source/timezone markers. Missing trend fields fall back to synthetic entries with explicit `dataSource` / `isSynthetic` markers.
