# Integration Checklist

## Required Before Phase Review

- `pnpm build` passes.
- No UI component directly calls public weather APIs.
- All weather data reads pass through `WeatherDataManager`.
- Static fallback exists for each P0 layer.
- OPFS failures do not blank the map.
- Current layer name, unit, legend, and sampled value are visible.
- Timeline can be dragged and played.
- MapLibre and weather overlay resize together.
- Search selection, active `regionKey`, data reload, and map fly-to are wired together.
- Fullscreen weather overlays request and render a global grid by default; search and click regions must not shrink the active layer to a local bbox.
- Temperature fields show value-driven cold/mild/warm colors from real `temperature_2m` values or explicitly labeled fallback data.
- Wind particles remain driven by sampled grid `u/v` values and are not randomized into fake wind direction or speed.
- Zoomed Temperature, Rain, and Clouds retain distinct visual ranges and do not collapse into a single blue/flat color.
- Temperature legend/rendering range is `-40..40 °C`, Rain is `0..50 mm/h`, Clouds is `0..100%`, and Pressure is `960..1040 hPa`.
- Pressure isolines are enabled by default for the pressure layer, use `4 hPa` contour spacing, and expose halo, main line, and `hPa` label layers.
- Point weather shows a seven-day local forecast trend when available, including high/low temperatures and rain signal.
- UI labels distinguish current overlay sampling from point forecast details.
- Visible UI copy is Chinese-first, with only standard weather units/model abbreviations left in English.
- Model/source UI and grid metadata must not imply official NOAA GFS, ECMWF, or CMA ingestion. For the current MVP, GFS/ECMWF/CMA options are Open-Meteo-backed forecast-grid adapters.
- Timeline review must use the integrated contract: playback exposes discrete 3-hour UI frames, and the data provider supports linear interpolation for scalar values plus wind `u/v` when callers request a between-hour `forecastTime`.
- Bottom point detail must preserve `PointWeather.name`, render seven local daily rows from `dailyForecast` or the compatible `forecastDays` alias, and render local hourly trend samples from `hourlyTrend` when present.
- Performance review must include `docs/performance-evidence.md`; current acceptance scope is desktop web only. GPU-backed desktop Wind play+pan measured 198.6 FPS and 197.4 FPS on Chrome headless-new with D3D11 ANGLE / NVIDIA RTX 4060 Laptop GPU, valid wind layer, 1366x768 canvas, and normal release recovery. Desktop base Wind performance P1 is closed. Software-GL results remain conservative environment risk evidence only, not a desktop acceptance blocker. Mobile evidence is retained as historical reference and is no longer a current blocker.
- Radar and Satellite are active P2 raster tile overlays in the current desktop runtime scope. The shared layer contract is `WeatherLayerId = GridWeatherVariable | RasterWeatherLayerId`; existing `WeatherVariable` remains the backward-compatible grid-only alias. Invalid/corrupt persisted layer values still normalize to a safe implemented layer, while persisted `satellite` remains legal.
- Raster tile layers must not request `WeatherDataManager.getWeatherData()` or require a `WeatherGrid` sample. Clicked point weather remains active and must continue passing clicked `lat/lon` to point forecast data.
- Pressure remains an active selectable grid layer in the shared runtime contract: `WeatherLayerId` includes `pressure`, settings labels it as `气压`, App passes the resolved active layer, and `weatherStore.loadActiveGrid()` requests `WeatherDataManager.getWeatherData({ variable: 'pressure' })`. The right-side circular layer entry is UI-owned by 02.
- 03 owns public raster tile metadata/URL/time fields through `RasterOverlayMeta`; 01 owns MapLibre raster source/layer attachment; 02 owns visible layer controls, settings, legend, and Chinese copy. 06 owns only the cross-module contract and App/store routing.
- Raster overlay desktop smoke should cover Radar and Satellite runtime paths: attach a MapLibre raster source/layer without blanking when metadata is available, keep the reference label overlay visible, hide weather/particle canvases for raster layers, and clear the active raster overlay when returning to grid layers.
- Satellite raster metadata must remain seam-safe for MapLibre: default provider/config uses the EPSG:3857 GIBS BlueMarble `GoogleMapsCompatible_Level8` mosaic, carries WebMercator bounds/native zoom metadata, and must not default to daily MODIS/VIIRS swath products that show diagonal acquisition gaps. Radar metadata is unchanged.
- Desktop performance levels use the shared `PerformanceLevel` contract: `auto`, `low`, `medium`, `high`, `ultra`. App passes `settings.performanceLevel` to both `LayerSettingsPanel` and `WeatherMap`, and listens for `update:performance-level` from the settings panel to call `settings.setPerformanceLevel(level)`. 04 targeted retest passed: low/medium/high/ultra updated the visible active button, runtime debug `performanceLevel`, and Wind budget profile.
- IndexedDB metadata/cache index is implemented in `src/storage/CacheIndex.ts` and passed 04 browser smoke: IndexedDB write/read was visible in `map-cloud-weather-cache-index.entries`, and a forced async-driver failure still wrote through the sync fallback without breaking the map/weather debug state. 03 owns storage behavior; future storage work should preserve the existing weather/raster request identities and unavailable/fallback behavior.
- Waves is active in the desktop runtime grid contract: `GridWeatherVariable` / `WeatherLayerId` includes `waves`, while legacy `WeatherVariable` remains the five existing atmospheric layers for backward compatibility. Settings treats `waves` as a grid layer with label `浪高` and default opacity `0.6`, and store/App routing should request a normal `WeatherGrid` rather than raster metadata. Data must come from Open-Meteo Marine `wave_height` in meters; missing/land/provider failures must not be labeled as true live marine data. Hurricane remains a planned vector overlay, and 3D globe remains out of scope. Tile merge is an internal 03 manifest/merge boundary that must still return `WeatherGrid` to existing store/map callers. `src/types/weather.ts` owns the single shared `WeatherTileManifest` / `WeatherTileDescriptor` shape, and `src/api/weatherTiles.ts` reuses it.
- Waves visible-layer smoke is recorded in `docs/waves-layer-smoke-evidence.md`; the earlier synthetic/fallback/noData issue was superseded by the 2026-08-12 targeted fix validation in `docs/ui-data-render-fix-smoke-evidence.md`. Current 04 recommendation is Passed for desktop: production Chinese copy is intact, the right rail shows only the seven implemented layers, Waves ocean sampling shows a real meter value, unavailable/synthetic wave samples are protected by component/API tests, and raster layers still attach MapLibre source/layer while hiding weather canvases.

## Current V3.1 Gap Disposition

- P0 visual clarity and global weather layer scope are closed for the current candidate by the integrated 01/02/06 work.
- P1 integrated for this review pass: Open-Meteo-backed model semantics, timeline discrete/interpolation contract, seven-day plus hourly point detail contract, cleanup/performance evidence, and desktop GPU-backed Wind play+pan performance.
- P1 performance disposition: desktop base Wind play+pan performance is closed under the current desktop-only acceptance scope. SwiftShader/software-GL remains a conservative risk note only. Mobile overlap/performance evidence is retained as historical reference, not as a current release blocker. Performance-level App/store/UI/runtime routing is closed by 04 targeted retest.
- Raster overlay disposition: desktop Radar/Satellite remain current runtime candidates. In the performance-level retest, Radar metadata was provider-unavailable (`missing-config`) but did not blank the map or restart weather canvas animation; Satellite attached normally in the historical smoke. Live public tile availability remains provider/network dependent, but unavailable metadata must not blank the map.
- CacheIndex disposition: IndexedDB metadata and localStorage/sync fallback smoke passed in the browser. Browser-support gaps remain a non-blocking fallback path as long as map/weather data continues to render.
- P2 desktop scope now has runtime grid contract activation for Waves plus shared contracts for Hurricane and weather tile/merge architecture. `mergeWeatherGridTiles()` exists as a 03 architecture helper, but runtime weather-tile ingestion, Hurricane data/render/UI, 3D globe, and mobile-specific raster acceptance remain later owner work. Waves desktop acceptance is closed for the current targeted fix pass by `docs/ui-data-render-fix-smoke-evidence.md`; future review should keep checking that fallback/unavailable marine values are never presented as true `x.x m` wave heights.

## Cleanup

- Remove generated template assets not used by the product.
- Remove abandoned experiments and temporary scripts.
- Keep source, lockfile, static weather JSON, docs, and required public assets.
- Do not ship generated `dist/`, local `node_modules/`, temporary smoke scripts, or temporary Chrome profile directories. `D:\CodexShared\map-cloud-*` JSON/screenshots remain review evidence unless total-control explicitly requests evidence cleanup.
