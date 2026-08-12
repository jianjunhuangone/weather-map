# Windy-Like Weather Map Project Brief

## Product

Build a pure frontend global weather visualization app inspired by Windy desktop: fullscreen map first, floating controls, right-side layer switching, bottom timeline, weather legend, picker, and popup.

## Users

Weather-curious desktop and mobile users who want to scan animated global and regional weather fields without logging in or running a backend.

## MVP Workflows

1. Open the page and see a fullscreen bright global weather map centered on East Asia.
2. Switch Wind, Temperature, Rain, Clouds, and Pressure layers from a compact right-side rail.
3. Drag or play the bottom timeline and see the active weather layer change by frame.
4. Search local regions from `regions.json`, fly the map there, and load data by `regionKey`.
5. Click the map to show sampled weather values and point weather where public API access is available.
6. Change forecast model, altitude, particles, isolines, and opacity from the layer settings panel.

## Non-Goals For First Version

- No self-hosted backend, database, queue, cache service, server API, or WebSocket.
- No Windy trademarks, private APIs, protected assets, or copied code.
- No production-grade GRIB parsing in the browser yet.
- No 3D globe in the first release, only a reserved architecture path.

## Data

All weather reads go through `WeatherDataManager` using this priority:

1. Memory cache
2. OPFS JSON cache
3. Public provider adapter
4. Region static fallback JSON
5. Global static fallback JSON

Data identity is `{regionKey}:{model}:{variable}:{level}:{forecastTime}`. JSON must validate metadata before rendering. Stale data may render immediately while refresh runs in the background.

## Delivery

Static Vue 3 + TypeScript + Vite app. It must build to static files and run without a project-owned backend.
