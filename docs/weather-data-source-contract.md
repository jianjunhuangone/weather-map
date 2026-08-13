# Weather Data Source Contract

## Overlay sample vs point forecast

The weather UI has two independent data paths after a map click:

- Overlay sample: `SampledWeatherValue` is sampled from the currently loaded `WeatherGrid` at the clicked coordinate. It represents the visible layer value, such as a bilinear rain-grid sample.
- Point forecast: `PointWeather` comes from `WeatherDataManager.getPointWeather()`, normally the Open-Meteo point forecast/current API. It represents point conditions and daily details for the clicked coordinate.

These values may legitimately differ. For example, a global rain overlay can sample `0.5 mm` from the gridded layer while the point forecast reports `0.0 mm/h` for the current hour. That is not a data identity bug unless the `dataSource`, variable, time, or coordinates are mislabeled.

Temperature point fallback must not treat a coarse overlay sample as a trusted point observation. When the Open-Meteo point API succeeds, `PointWeather.temperature` is the provider current `temperature_2m` value and must stay primary even if the active temperature overlay samples a different value. If the point API fails, `WeatherDataManager.getFallbackPointWeather()` may only sample a cached temperature `WeatherGrid` when the grid is non-synthetic, non-unavailable, covers the clicked coordinate, and has sufficiently local spacing for a point fallback. Coarse global overlays remain overlay context only; synthetic fallback point fields stay marked `dataSource = 'synthetic'`, `isSynthetic = true`.

## Source fields

Use these fields to label source and quality:

- Overlay source: `WeatherGrid.meta.provider`, `meta.dataSource`, `meta.isSynthetic`, `meta.variable`, `meta.unit`, and `meta.forecastTime`.
- Point source: `PointWeather.dataSource`, `PointWeather.isSynthetic`, `forecastAt`, `observedAt`, `lat`, and `lon`.

`PointWeather.name` is only the clicked point display name. It must not be used as the region key or as proof that the overlay grid came from the same local region.

## Model Source Semantics

The release-candidate MVP does not ingest official NOAA GFS, ECMWF, or CMA files directly. Model switches are public-data adapters backed by Open-Meteo forecast data:

- `gfs`: `Open-Meteo-backed MVP Forecast Grid (GFS adapter, not official NOAA GFS ingest)`
- `ecmwf`: `Open-Meteo-backed MVP Forecast Grid (ECMWF adapter, not official ECMWF ingest)`
- `cma`: `Open-Meteo-backed MVP Forecast Grid (CMA adapter, not official CMA ingest)`

UI should display `WeatherGrid.meta.provider` with `meta.model` rather than implying official model ingestion. `meta.dataSource = 'forecast-api'` still means the values came from a live public forecast API, not static or synthetic fallback.

## Timeline Semantics

`WeatherDataManager.getTimeline()` currently returns discrete 3-hour frames for playback controls. When a grid is requested for a time between adjacent Open-Meteo hourly samples, `OpenMeteoProvider.getGrid()` linearly interpolates scalar values and wind `u/v` components between those neighboring hours.

UI copy can describe this as `3小时播放帧，小时级数据线性插值`. If a layer comes from `static-fallback` or `synthetic`, interpolation quality should not be presented as live forecast precision.

## Raster Overlay Semantics

`WeatherDataManager.getRasterOverlay()` returns `RasterOverlayMeta` for desktop web raster layers. UI/map code should check `available` before adding a MapLibre raster source.

- Radar uses RainViewer Public Weather Maps API: `https://api.rainviewer.com/public/weather-maps.json`.
- Radar tile template is generated from RainViewer `host` + latest usable `radar.past` frame path, falling back to `radar.nowcast` only when no past frame exists.
- Radar tiles use `{host}{path}/512/{z}/{x}/{y}/2/1_1.png`, source label `RainViewer no-key public radar`, and attribution `Weather data by RainViewer (rainviewer.com)`.
- Satellite provider metadata defaults to a WebMercator-compatible near-real-time NASA GIBS MODIS true-color source:
  `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/{date}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`.
- Daily corrected-reflectance products can contain swath gaps or diagonal seams in global views, so provider metadata must explicitly carry internal `quality.providerApproved = true`, `quality.swathRiskAccepted = true`, and `quality.sourceMode = 'near-real-time'` before the MapLibre adapter will render that URL. Unmarked MODIS/VIIRS/GOES swath-like metadata is normalized back to the seamless NASA GIBS BlueMarble source:
  `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_NextGeneration/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg`.
- The rollback path is code/Git based, not a user-visible web switch: `src/api/providers/NasaGibsProvider.ts` keeps `SATELLITE_PROVIDER_MODE` as the one-line provider fallback constant (`nrt` or `seamless`), and reverting the satellite-provider commit returns to the previous BlueMarble-only behavior.
- Failed raster metadata requests return `available: false`, `dataSource: 'unavailable'`, `urlTemplate: ''`, `errorReason`, and attribution/source fields. UI should show a nonblocking unavailable state instead of adding a blank tile layer.

## Marine Waves Contract

Waves are an active desktop scalar grid overlay contract, not a raster tile or vector storm track. The stable layer id is `waves`, represented by `MarineGridWeatherVariable`, `GridWeatherVariable`, and `WeatherLayerId`. The legacy `WeatherVariable` alias remains the five existing atmospheric layers for backward compatibility with owner maps that are not waves-ready yet.

- Source: Open-Meteo Marine Weather API.
- MVP variable: `wave_height`.
- Unit: `m`.
- Optional follow-up variables: `wave_direction` in degrees and `wave_period` in seconds.
- Request shape: the runtime store may request `GridRequest` / `WeatherRequest` with `variable: 'waves'`, `level: 'surface'`, and the current `forecastTime`; 03 internally maps it to Open-Meteo Marine `wave_height`.
- Rendering expectation for 01: `waves` is a scalar `WeatherGrid` layer with unit `m`; it should use a wave-height color/texture path, not wind particles or raster tile logic.
- Data expectation for 03: marine grids must keep source fields on `WeatherGrid.meta`, use `unit: 'm'`, and must not masquerade as atmospheric forecast grids.
- Land/noData expectation: Open-Meteo Marine grid requests use `cell_selection=sea`, so 03 applies a coarse land mask after fetching. Obvious land cells must be written as `meta.noData` even if the API returns a nearest-sea value for that coordinate.
- Failure expectation: missing marine data, land-only cells, provider errors, and empty `wave_height` must be surfaced as `dataSource = 'unavailable'` all-`noData` grids or clearly marked static fallback. They must not be labeled as true live marine data or fabricated into `forecast-api` values.

`hurricane` and 3D globe remain outside the active runtime layer union in this pass.

## Tropical Cyclone Vector Overlay Contract

Hurricane/typhoon data must not be forced into `WeatherGrid`. It is a vector/storm overlay with independent feature metadata.

- Stable layer id: `hurricane`.
- Layer type: `VectorWeatherLayerId` / `TropicalCycloneOverlayMeta`.
- Request shape: `TropicalCycloneOverlayRequest`, with optional basin filter.
- Feature shape: `TropicalCycloneFeature`, including `id`, `name`, `lat`, `lon`, optional `basin`, `classification`, `status`, `advisoryNumber`, `windKt`, `pressureHpa`, `track`, and `forecastTrack`.
- Source direction: NOAA/NHC current storms JSON and GIS products for Atlantic/eastern Pacific coverage; other basins require explicit source labeling if added later.
- Failure behavior: return `available: false`, an empty `features` array, and `errorReason`; do not blank the map.

01 owns MapLibre vector/source rendering, forecast-track styling, and labels. 02 owns visible controls/copy. 03 owns source normalization and fallback metadata.

## Weather Tile Merge Boundary

Weather tile/merge is an internal data architecture for 03 and must not change the existing `WeatherDataManager.getWeatherData(request: GridRequest): Promise<WeatherGrid>` caller contract.

- `WeatherTileManifest` describes tiled grid payload identity, bbox, resolution, unit, freshness, and tile descriptors.
- `WeatherTileDescriptor` describes one tile's z/x/y or bbox identity, optional path/checksum, and noData marker.
- `WeatherTileMergeRequest` lets storage/provider code merge only the viewport or requested manifest scope.
- The public store/map path should still receive a `WeatherGrid` with a complete `WeatherGridMeta`.
- Active raster layers (`radar`, `satellite`) remain raster metadata paths and must not use grid sampling.

## Cache Index Semantics

Weather grid bytes remain stored in OPFS when available. `CacheIndex` stores only metadata needed to find and validate cached files:

- `key`: request identity generated from model, variable, level, time, and region.
- `path`: OPFS relative path for the cached JSON payload.
- `createdAt` / `expiresAt`: metadata freshness timestamps copied from `WeatherGrid.meta`.

The cache index keeps its synchronous API for the OPFS read/write path. It loads localStorage metadata synchronously, hydrates IndexedDB metadata in the background, and writes both localStorage and IndexedDB snapshots after mutations. IndexedDB is the preferred metadata persistence layer; localStorage and memory are fallback layers.

Cache metadata is always optional. If IndexedDB is unavailable, localStorage is damaged, quota is exceeded, or entries fail validation, the index drops/ignores the bad metadata and weather loading continues through OPFS, public APIs, static fallback, or synthetic fallback. Cache index failure must never blank the map.

## Weather Tile Merge Semantics

The MVP global Open-Meteo grid path remains unchanged. Future higher-resolution weather tiles are described by the shared `WeatherTileManifest` / `WeatherTileDescriptor` contracts from `src/types/weather.ts` and merged by `mergeWeatherGridTiles()` before being handed to existing `WeatherDataManager.getWeatherData()` callers as a normal `WeatherGrid`. `src/api/weatherTiles.ts` re-exports those shared types and must not define a second public manifest shape.

Manifest entries describe:

- `west` / `east` / `south` / `north`
- `tileSize` and `resolution`
- `forecastTime`
- `variable`, optional `model`, `level`
- `unit`, `createdAt`, `expiresAt`, optional `dataSource`
- `tiles` with z/x/y, bbox, optional path/checksum/noData; the current JSON-grid merge helper validates each loaded tile's `WeatherGrid.meta.nx/ny` against manifest `tileSize`

Merge strategy is `dedupe-first-valid`: tile coordinates are derived from each tile bbox/shape, exact overlapping boundary points are de-duplicated, and the first valid non-`noData` value wins. Diagnostics report tile count, duplicate points, and noData points. Scalar grids merge into `data`; wind grids merge `u` and `v` on the same coordinate grid. Mixed scalar/wind tile sets or identity mismatches are rejected.

## Waves Runtime Bridge

03 provides a runtime bridge for `variable: 'waves'` requests and routes them to Open-Meteo Marine when callers pass the active grid layer id. The bridge keeps the public `WeatherDataManager.getWeatherData()` signature unchanged and uses explicit unavailable/static/synthetic fallback metadata when live marine data cannot be used.

- Endpoint: `https://marine-api.open-meteo.com/v1/marine`
- Hourly fields: `wave_height`, `wave_direction`, `wave_period`
- Options: `timezone=auto`, `cell_selection=sea`, no API key for non-commercial public use

The Marine grid provider returns `WeatherGrid` scalar data with `meta.variable = 'waves'`, `unit = 'm'`, `provider = 'Open-Meteo Marine Wave Forecast'`, `dataSource = 'forecast-api'`, and `isSynthetic = false` only when at least one unmasked sea cell has valid `wave_height`. Missing land/sea cells remain `meta.noData`; if no valid wave height exists, the provider rejects the response so `WeatherDataManager` can fall back.

`waves` must not use the generic `SyntheticGridProvider`. When Marine API is unavailable, `WeatherDataManager` first tries the global static marine fallback at `public/weather-data/fallback/global/gfs/waves/surface/latest.json`. That grid is visible over global oceans, keeps land cells as `meta.noData`, uses `unit = 'm'`, and is labeled `dataSource = 'static-fallback'`, `isSynthetic = false`, so UI can show it as a non-realtime fallback rather than live forecast. When Marine API and static JSON are both unavailable, `WeatherDataManager` returns provider `Open-Meteo Marine Wave Forecast unavailable`, `dataSource = 'unavailable'`, `isSynthetic = false`, and every value equals `meta.noData`.

## Recommended UI copy

- For WeatherPicker / overlay sample: `图层采样（双线性插值）`
- For BottomWeatherDetail / point detail: `点位预报（当前小时）`
- For real provider data: `真实预报`
- For static fallback grids: `备用图层`
- For synthetic point/grid fallback: `估算数据`

If both panels are visible and the values differ, prefer explaining the source rather than forcing the numbers to match: `图层值来自当前网格，详情值来自点击点预报，时间和分辨率可能不同。`
