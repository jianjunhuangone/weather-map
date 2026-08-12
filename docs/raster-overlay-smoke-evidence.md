# Raster Overlay Desktop Smoke Evidence
**Version 0.1.0** - 04 Risk Cleanup - 2026-08-11

---

## AI READING INSTRUCTION

Read `[SPEC]` blocks for current Radar/Satellite desktop smoke evidence. This pass is desktop-only; mobile is not a current acceptance target.

---

## 1. Scope

**[SPEC]**
- Role: `04 Risk Cleanup | Performance, dependencies, and cleanup`.
- Candidate scope: public raster tile Radar and Satellite layers.
- Source code implementation was not changed by this evidence pass.
- Desktop smoke method: Chrome `headless=new`, 1366x768 desktop viewport, CDP layer switching through the visible layer rail.
- D3D11 headless launch was blocked by local policy in this 04 session, so the smoke used the previously allowed SwiftShader-safe Chrome command. Final desktop Wind performance acceptance remains the GPU-backed evidence in `docs/performance-evidence.md`.
- Evidence JSON: `D:\CodexShared\map-cloud-phase-raster-desktop-smoke-evidence.json`.
- Screenshots:
  - `D:\CodexShared\map-cloud-phase-raster-desktop-initial-wind.png`
  - `D:\CodexShared\map-cloud-phase-raster-desktop-radar.png`
  - `D:\CodexShared\map-cloud-phase-raster-desktop-satellite.png`
  - `D:\CodexShared\map-cloud-phase-raster-desktop-wind-return.png`
  - `D:\CodexShared\map-cloud-phase-raster-desktop-temperature-return.png`

## 2. Validation

**[SPEC]**
- `pnpm test` passed: 32 files / 141 tests.
- `pnpm build` passed.
- No new package dependency was introduced in `package.json`; dependencies remain `@lucide/vue`, `d3-contour`, `maplibre-gl`, `pinia`, `three`, and `vue`.
- No project-local temporary screenshot/log/map artifacts were found outside `node_modules`, `dist`, and `public/weather-data`. `D:\CodexShared\map-cloud-*` files are retained review evidence.

## 3. Desktop Smoke Results

**[SPEC]**

| Step | Active layer | Raster debug | MapLibre source/layer | Label overlay | Weather canvas | RAF smoke | Screenshot |
|---|---|---|---|---|---|---:|---:|
| Initial Wind | `wind` | idle | source false / layer false | visible | block | 12.6 FPS | 364638 bytes |
| Radar | `radar` | attached | source true / layer true | visible | none | 50.3 FPS | 360674 bytes |
| Satellite | `satellite` | attached | source true / layer true | visible | none | 60.5 FPS | 1241701 bytes |
| Return Wind | `wind` | idle | source false / layer false | visible | block | 13.1 FPS | 368841 bytes |
| Return Temperature | `temperature` | idle | source false / layer false | visible | block | 10.3 FPS | 499370 bytes |

**[SPEC]**
- Radar and Satellite did not blank the map in the desktop smoke. Screenshots are non-empty and `hasMapCanvas` was true throughout.
- Radar attached a MapLibre raster source/layer: `activeLayer = radar`, `status = attached`, `hasSource = true`, `hasLayer = true`.
- Satellite attached a MapLibre raster source/layer: `activeLayer = satellite`, `status = attached`, `hasSource = true`, `hasLayer = true`.
- Raster layers hide the weather and particle canvases (`display = none`) while keeping the reference label overlay visible. This preserves Chinese label readability above raster tiles.
- Returning to Wind and Temperature cleared the active raster overlay: `rasterOverlay.activeLayer = null`, `status = idle`, `hasSource = false`, `hasLayer = false`.
- No obvious desktop performance regression was observed for raster switching in this conservative smoke: Radar measured 50.3 FPS and Satellite measured 60.5 FPS under the allowed headless path. Grid-layer SwiftShader FPS remains conservative historical risk evidence only and is not the desktop GPU acceptance gate.

## 4. Residual Risk

**[SPEC]**
- Live public tile availability remains network/provider dependent. The implementation records unavailable metadata without blanking the map; this smoke observed attached raster layers for both Radar and Satellite.
- The smoke validates the active raster source/layer and return-to-grid cleanup. Complete old-source removal during raster-to-raster switching is also covered by `TileRasterOverlayController` tests.
- Desktop GPU-backed Wind performance P1 remains closed by `docs/performance-evidence.md`; Radar/Satellite desktop smoke adds no new P1 blocker.

## Changelog

**[SPEC]**
- 0.1.0: Added desktop Radar/Satellite raster overlay smoke evidence.
