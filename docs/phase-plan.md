# Phase Plan

## Phase 1: Definition, Foundation, And First MVP Spine

Outcome: runnable static Vue app with a Windy-like fullscreen map skeleton, stable contracts, data fallback path, and placeholder weather overlays.

Acceptance:

- App builds with `pnpm build`.
- Fullscreen map loads without a backend.
- Interface copy is Chinese-first while keeping standard meteorological units and model abbreviations.
- Search region selection drives MapLibre `flyTo` without forcing fly-to during free map dragging.
- Wind, Temperature, Rain, Clouds, and Pressure can be selected.
- Timeline and play state update active forecast time.
- WeatherDataManager can return valid fallback data.
- OPFS path is implemented with graceful fallback when unsupported.

## Phase 2: MVP Weather Experience

Outcome: complete P0 user flows.

Current checkpoint:

- P0 real global basemap is connected through MapLibre/OpenFreeMap with OSM fallback.
- 05 unified phase review passed the map connection and affected UI overlap recheck.
- Weather layer/data fallback integration passed targeted review after fixing the pressure contour worker clone path.
- Store glue now uses intent-specific region resolution for map center versus click requests.
- Scalar weather layers and Windy-like Chinese light UI passed phase review across desktop and mobile viewports.
- Wind particle clarity/performance, UI polish, and click-location display-name fixes passed targeted review.
- Point weather display names now represent the clicked location, with reverse-geocoding when available and coordinate fallback when not.
- Point weather details now include localized conditions, high/low temperature fields, source labeling, and a bottom detail panel.
- Wind and scalar weather animations are driven by real or explicitly labeled fallback grids; synthetic data must be marked and cannot masquerade as forecast data.
- Next work should focus on release hardening: bundle size, provider realism, cleanup, and static deployment preparation.

Current parallel owners:

- UI fidelity owner: `src/components/search`, `src/components/layers`, `src/components/layer-settings`, `src/components/timeline`, `src/components/legend`, `src/components/picker`, `src/components/popup`, `src/style.css`.
- Map interaction owner: `src/components/map`, `src/weather`, `src/shaders`, `src/workers`.
- Data integration owner: `src/api`, `src/storage`, `src/region`, `public/weather-data`.
- Total Control owner: `src/App.vue`, root manifests, project docs, final integration, dependency decisions, cleanup, and phase review routing.

Acceptance:

- Map click produces picker/popup values sampled from active grid.
- Layer settings update opacity, altitude, model, particles, and isolines.
- Wind has animated particles plus a color field.
- Temperature, Rain, Clouds, and Pressure show continuous color fields.
- Pressure isolines are generated through d3-contour or worker path.
- Static fallback works when public API fails.

## Phase 3: Integration And Release

Outcome: polished static deploy candidate.

Current checkpoint:

- Weather overlay requests the `global` grid by default; search and click regions only drive map movement and point weather.
- Open-Meteo global grids cover lon `-180..180`, lat `-85..85`, with a `16x9` MVP grid for Wind, Temperature, Rain, Clouds, and Pressure.
- Temperature grids use real `temperature_2m` values when the public provider is available and preserve explicit static/synthetic fallback metadata when not.
- Temperature color presentation has cold, mild, and warm buckets in the legend and rendering path.
- Wind rendering supports adjacent world copies and clearer particle density, lifetime, stroke width, and speed scaling while still sampling grid `u/v` values.
- Phase review passed the global coverage, temperature color mapping, wind particle, open basemap, and clicked-location regressions.
- Zoomed Temperature, Rain, and Clouds now use Windy-like high-contrast visual ranges, rain bands/particles, and grey-white cloud texture without changing the open basemap contract.
- Temperature/Rain/Clouds/Pressure visual ramps now align with V3.1 legend semantics: Temperature `-40..40`, Rain `0..50 mm/h`, Clouds `0..100%`, Pressure `960..1040 hPa`.
- Pressure isolines are visible by default at `4 hPa` spacing with halo, dark main stroke, and along-line `hPa` labels.
- Point weather includes a seven-day local forecast trend with daily high/low temperature and rain probability/amount. Overlay samples and point forecasts are labeled as separate data products.
- P1 data/source semantics are aligned for the current review candidate: GFS/ECMWF/CMA model options are labeled as Open-Meteo-backed MVP forecast-grid adapters, not official NOAA/ECMWF/CMA ingest.
- Timeline semantics are explicit: UI playback uses discrete 3-hour frames, while Open-Meteo grid reads can linearly interpolate scalar values and wind `u/v` components between adjacent hourly samples when a between-hour `forecastTime` is requested.
- Point detail now shares the `PointWeather` contract across store and UI: clicked-location `name` is preserved, `dailyForecast`/`forecastDays` remain bridged, and `hourlyTrend` provides local-time point forecast samples.
- Performance and cleanup evidence is recorded in `docs/performance-evidence.md`. Under the current desktop-web-only acceptance scope, GPU-backed desktop Wind play+pan is closed with 198.6 FPS / 197.4 FPS on Chrome D3D11 / NVIDIA RTX 4060 evidence; SwiftShader software-GL remains conservative environment-risk evidence only, and mobile history is reference-only.
- Bundle output is split into smaller entry/vendor/map/3D chunks; the app build no longer emits the previous large-entry warning.
- V3.1 P0 visual gaps from `docs/requirements-gap-audit.md` are closed for the current review candidate. P1 source semantics, timeline contract, point-detail data fields, cleanup evidence, and desktop GPU-backed performance evidence are integrated; no P1 performance blocker remains under the desktop-only scope. P2 contract/architecture work for extension layers, cache, performance levels, and tile merge is documented in this phase; runtime activation and visible layer implementation remain later owner work.
- Desktop P2 raster-layer work keeps Radar and Satellite as active desktop raster overlays. The shared contract separates grid variables (`wind`, `temperature`, `rain`, `clouds`, `pressure`, `waves`) from active raster tile overlay layers (`radar`, `satellite`) through `WeatherLayerId`, `GridWeatherVariable`, `RasterWeatherLayerId`, and `RasterOverlayMeta`.
- Store/App glue treats raster layers as tile overlays: raster selection does not call `WeatherDataManager.getWeatherData()`, does not sample a `WeatherGrid` for the picker, and still allows clicked point weather to load from the clicked coordinates.
- Desktop Radar/Satellite raster overlay smoke is recorded in `docs/raster-overlay-smoke-evidence.md`. Raster layers keep the reference label overlay visible, hide weather/particle canvases while active, and clear raster state when returning to grid layers.
- Desktop performance-level contract is connected at the shared glue layer: `PerformanceLevel` values are `auto`, `low`, `medium`, `high`, and `ultra`; settings default to `auto`, can be changed through the `LayerSettingsPanel` `update:performance-level` event, and are passed from App to `WeatherMap` for 01 to consume.
- IndexedDB metadata/cache index is implemented in `src/storage/CacheIndex.ts` and has passed the browser smoke path with IndexedDB plus sync fallback behavior.
- Waves is now activated as a desktop runtime grid contract: `GridWeatherVariable` / `WeatherLayerId` includes `waves`, while legacy `WeatherVariable` remains the five existing atmospheric layers for backward compatibility. Settings labels it as `浪高`, default opacity is `0.6`, and runtime store/App glue treats it like other scalar `WeatherGrid` layers. Its true data source must be Open-Meteo Marine `wave_height` in meters; missing, land-only, or failed marine reads must not be presented as live forecast values.
- 04 desktop Waves smoke is recorded in `docs/waves-layer-smoke-evidence.md`; the earlier synthetic/fallback/noData issue was superseded by the 2026-08-12 targeted fix validation in `docs/ui-data-render-fix-smoke-evidence.md`. Current desktop recommendation is Passed: the fixed candidate keeps production Chinese UI copy intact, shows only implemented right-rail layers, displays a real ocean wave-height sample, protects unavailable/synthetic Waves values through component/API tests, and preserves Radar raster behavior.
- Shared contracts remain defined for `hurricane` as a planned vector/storm overlay and weather tile/merge architecture as an internal 03 boundary that preserves the existing `WeatherGrid` caller contract. `src/types/weather.ts` owns the single shared `WeatherTileManifest` / `WeatherTileDescriptor` shape, reused by the 03 tile merge helper.
- Remaining implementation items not in this desktop pass: Hurricane data/render/UI, 3D globe, mobile-specific raster acceptance, and runtime weather-tile ingestion. The 03 tile merge helper exists as contract/architecture preparation and must still be integrated before runtime use. Future Waves work should preserve the current no-synthetic/no-fake-value contract.

Acceptance:

- Desktop and mobile layouts are usable.
- UI resembles Windy layout structure without using protected branding/assets.
- Temperature, Rain, Clouds, and Pressure do not collapse into a single color wash under global or zoomed views.
- Pressure layer shows default `4 hPa` isolines with halo/main stroke/labels when isolines are enabled.
- No dead scaffold files, abandoned alternatives, or unused dependencies.
- Build artifacts are clean and only required source/data remain.
