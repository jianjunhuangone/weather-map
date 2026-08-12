# Architecture Contracts

## Selected Stack

- Vue 3 + TypeScript + Vite
- Pinia for UI and settings state
- MapLibre GL JS for map/GIS
- Three.js + WebGL2 + GLSL for weather overlays
- d3-contour for pressure isolines
- Web Worker for grid parsing and contour work
- OPFS for runtime JSON cache with IndexedDB-ready cache index structure
- Static JSON under `public/weather-data` for fallback

## Module Boundaries

- `src/components/*`: Vue UI only. UI may call stores and manager methods, but must not call NOAA, Open-Meteo, or other providers directly.
- `src/api/*`: provider adapters and `WeatherDataManager`.
- `src/storage/*`: Memory, OPFS, static JSON, and cache index.
- `src/region/*`: region search and bbox matching.
- `src/weather/*`: layer classes, sampling, color ramps, and render orchestration.
- `src/workers/*`: large-grid parsing and derived computations.
- `public/weather-data/*`: static manifest, regions, seed, and fallback data.

## Shared Interfaces

The canonical data contracts live in `src/types/weather.ts`.

Important contracts:

- `WeatherRequest`
- `WeatherGrid`
- `WindGrid`
- `WeatherProvider`
- `WeatherLayer`
- `Region`
- `PointWeather`

## Security And Privacy

- No application secrets in source.
- Public APIs are called directly from the browser only when they support unauthenticated access.
- User location is used only after a browser permission prompt and is not stored by default.

## Commands

- Install: `pnpm install`
- Dev: `pnpm dev`
- Typecheck/build: `pnpm build`
- Tests: `pnpm test`

## Parallel Ownership

- Total Control owns shared contracts, root manifests, `App.vue`, and final integration.
- UI task owns UI components under `src/components` except `src/components/map`.
- Data task owns `src/api`, `src/storage`, `src/region`, and `public/weather-data`.
- Renderer task owns `src/weather`, `src/shaders`, `src/workers`, and `src/components/map`.

Shared interfaces should only change through Total Control.

## Global Basemap Decision

- Primary runtime basemap: MapLibre GL JS rendering OpenFreeMap global vector tiles.
- Tile schema: OpenMapTiles-compatible source at `https://tiles.openfreemap.org/planet`.
- Local style: `src/components/map/weatherLightStyle.ts`, tuned for a Windy-like bright weather canvas and Chinese/local labels.
- Fallback styles: OpenFreeMap bright/positron/liberty global styles, then a light MapLibre/OpenStreetMap raster fallback or blank light weather background so overlays still run if external tiles fail.
- Chinese/local labels: labels must come from open map data fields such as `name:zh`, `name`, `name_en`, `name:latin`, and `name:nonlatin` through MapLibre style expressions or OpenMapTiles symbol layers.
- Forbidden map shortcuts: `WeatherMap.vue` must not maintain fixed country/city coordinate label lists, SVG geography lines, canvas-drawn basemap references, or hidden static geography overlays that imitate a real map.
- Future offline/self-host path: PMTiles/Protomaps or self-hosted OpenMapTiles archive, without changing Vue component contracts.
