# Phase 3 Performance And Cleanup Evidence
**Version 1.4.0** - 04 Risk Cleanup - 2026-08-11

---

## AI READING INSTRUCTION

Read `[SPEC]` blocks for recorded evidence and current release risk. This is smoke evidence, not a lab benchmark. Do not treat the screenshot artifacts in `D:\CodexShared` as cleanup targets.

---

## 1. Scope

**[SPEC]**
- Role: `04 Risk Cleanup | Performance, dependencies, and cleanup`.
- Source code implementation was not changed by this evidence pass.
- Performance method: Chrome headless CDP against `http://127.0.0.1:5179/`, viewport override, `requestAnimationFrame` interval sampling while timeline play was active and a synthetic mouse drag panned the map.
- Current acceptance scope: desktop web only. Mobile performance evidence is retained for historical reference, but mobile is no longer a current acceptance blocker.
- Final desktop acceptance method: Chrome `headless=new` with GPU enabled, `--enable-gpu --ignore-gpu-blocklist --use-angle=d3d11`, 1366x768 desktop viewport, CDP Wind play+pan drag smoke. The temporary local script used by total-control review was deleted after collection.
- Final GPU info: vendor `Google Inc. (NVIDIA)`, renderer `ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)`. This is not SwiftShader.
- PixelRatio runtime-removal retest artifacts:
  - `D:\CodexShared\map-cloud-phase3-wind-pixelratio-fixed-sample1-desktop-performance-evidence.json`
  - `D:\CodexShared\map-cloud-phase3-wind-pixelratio-fixed-sample2-desktop-performance-evidence.json`
  - `D:\CodexShared\map-cloud-phase3-wind-pixelratio-fixed-summary.json`
- PixelRatio runtime-removal retest screenshots:
  - `D:\CodexShared\map-cloud-phase3-wind-pixelratio-fixed-sample1-desktop-1366x768-wind.png`
  - `D:\CodexShared\map-cloud-phase3-wind-pixelratio-fixed-sample2-desktop-1366x768-wind.png`
- MapLibre render-budget retest artifacts:
  - `D:\CodexShared\map-cloud-phase3-wind-maplibre-budget-sample1-desktop-performance-evidence.json`
  - `D:\CodexShared\map-cloud-phase3-wind-maplibre-budget-sample2-desktop-performance-evidence.json`
  - `D:\CodexShared\map-cloud-phase3-wind-maplibre-budget-summary.json`
- MapLibre render-budget retest screenshots:
  - `D:\CodexShared\map-cloud-phase3-wind-maplibre-budget-sample1-desktop-1366x768-wind.png`
  - `D:\CodexShared\map-cloud-phase3-wind-maplibre-budget-sample2-desktop-1366x768-wind.png`
- Layer-rail hidden retest artifact: `D:\CodexShared\map-cloud-phase3-wind-layerrail-hidden-desktop-performance-evidence.json`.
- Layer-rail hidden retest screenshot:
  - `D:\CodexShared\map-cloud-phase3-wind-layerrail-hidden-desktop-1366x768-wind.png`
- Layer-rail hidden repeat artifact: `D:\CodexShared\map-cloud-phase3-wind-layerrail-hidden-repeat-desktop-performance-evidence.json`.
- Layer-rail hidden repeat screenshot:
  - `D:\CodexShared\map-cloud-phase3-wind-layerrail-hidden-repeat-desktop-1366x768-wind.png`
- Final 02 UI-chrome retest artifact: `D:\CodexShared\map-cloud-phase3-wind-final-desktop-performance-evidence.json`.
- Final 02 UI-chrome retest screenshot:
  - `D:\CodexShared\map-cloud-phase3-wind-final-desktop-1366x768-wind.png`
- Post-01/02 fifth UI-chrome retest artifact: `D:\CodexShared\map-cloud-phase3-wind-fifth-desktop-performance-evidence.json`.
- Post-01/02 fifth mobile sample artifact: `D:\CodexShared\map-cloud-phase3-wind-fifth-mobile-sample-performance-evidence.json`.
- Post-01/02 fifth retest screenshots:
  - `D:\CodexShared\map-cloud-phase3-wind-fifth-desktop-1366x768-wind.png`
  - `D:\CodexShared\map-cloud-phase3-wind-fifth-mobile-390x844-dpr2-wind.png`
- Post-01 fourth desktop retest artifact: `D:\CodexShared\map-cloud-phase3-wind-fourth-desktop-performance-evidence.json`.
- Post-01 fourth desktop retest screenshot:
  - `D:\CodexShared\map-cloud-phase3-wind-fourth-desktop-1366x768-wind.png`
- Post-01 third retest artifact: `D:\CodexShared\map-cloud-phase3-wind-third-performance-evidence.json`.
- Post-01 third retest screenshots:
  - `D:\CodexShared\map-cloud-phase3-wind-third-desktop-1366x768-wind.png`
  - `D:\CodexShared\map-cloud-phase3-wind-third-mobile-390x844-dpr2-wind.png`
  - `D:\CodexShared\map-cloud-phase3-wind-third-desktop-1366x768-temperature.png`
  - `D:\CodexShared\map-cloud-phase3-wind-third-mobile-390x844-dpr2-temperature.png`
- Post-01 retest artifact: `D:\CodexShared\map-cloud-phase3-wind-optimized-performance-evidence.json`.
- Post-01 second retest artifact: `D:\CodexShared\map-cloud-phase3-wind-second-performance-evidence.json`.
- Post-01 second retest screenshots:
  - `D:\CodexShared\map-cloud-phase3-wind-second-desktop-1366x768-wind.png`
  - `D:\CodexShared\map-cloud-phase3-wind-second-mobile-390x844-dpr2-wind.png`
  - `D:\CodexShared\map-cloud-phase3-wind-second-desktop-1366x768-temperature.png`
  - `D:\CodexShared\map-cloud-phase3-wind-second-mobile-390x844-dpr2-temperature.png`
- Post-01 retest screenshots:
  - `D:\CodexShared\map-cloud-phase3-wind-optimized-desktop-1366x768-wind.png`
  - `D:\CodexShared\map-cloud-phase3-wind-optimized-mobile-390x844-dpr2-wind.png`
  - `D:\CodexShared\map-cloud-phase3-wind-optimized-desktop-1366x768-temperature.png`
  - `D:\CodexShared\map-cloud-phase3-wind-optimized-mobile-390x844-dpr2-temperature.png`
- Pre-optimization artifacts retained for comparison:
  - `D:\CodexShared\map-cloud-phase3-performance-evidence.json`
  - `D:\CodexShared\map-cloud-phase3-performance-wind-warmup.json`
- Performance-level / CacheIndex stage smoke artifact: `D:\CodexShared\map-cloud-performance-level-cache-smoke.json`.
- Performance-level targeted retest artifact: `D:\CodexShared\map-cloud-performance-level-retverify-smoke.json`.

## 2. FPS Smoke Results

**[SPEC]**
Performance-level targeted retest after App/store/UI wiring fix, 1366x768 desktop, Chrome headless CDP with SwiftShader software-GL fallback:

| Requested UI level | Active UI button | Runtime `performanceLevel` before/after | Wind play+pan FPS | p95 frame | Long frames >50ms | Particle budget evidence | Result |
|---|---|---|---:|---:|---:|---|---|
| `low` | `低`, `aria-pressed=true` | `low` / `low` | 14.4 | 83.40 ms | 25 | 158 particles, min 120, frame interval 40 ms, moving interval 64 ms | Pass |
| `medium` | `中`, `aria-pressed=true` | `medium` / `medium` | 14.1 | 83.40 ms | 25 | 205 particles, min 180, frame interval 34 ms, moving interval 50 ms | Pass |
| `high` | `高`, `aria-pressed=true` | `high` / `high` | 13.9 | 83.40 ms | 25 | 293 particles, min 260, frame interval 24 ms, moving interval 40 ms, moving particles 52 | Pass |
| `ultra` | `极致`, `aria-pressed=true` | `ultra` / `ultra` | 13.5 | 83.40 ms | 24 | 390 particles, min 360, frame interval 16 ms, moving interval 34 ms, moving particles 93 | Pass |

**[SPEC]**
- The previous performance-level integration blocker is closed: clicking each visible selector updates both the active UI state and `window.__MAP_CLOUD_WEATHER_DEBUG__.state().performanceLevel`.
- Runtime quality/budget changes are visible: particle count increases from `158` (`low`) to `390` (`ultra`), frame interval tightens from `40 ms` to `16 ms`, and high/ultra enable non-zero moving particle budgets.
- SwiftShader FPS remains conservative and is not the desktop performance acceptance gate. The retest objective was event-chain and budget differentiation, not GPU-backed final FPS.
- Raster follow-up in the same retest confirmed Radar/Satellite keep the weather overlay animation stopped: active raster states reported `layer.animated = false`, weather canvas `display = none`, particle canvas `display = none`, and drag samples ended with animation still false.
- Radar metadata was `missing-config` in this particular run, so no raster source/layer was attached for radar; this is a provider/metadata availability condition and did not blank the map or restart weather canvas animation. Satellite attached normally with source `weather-satellite-raster-source` and layer `weather-satellite-raster`.

**[SPEC]**
Performance-level and CacheIndex stage desktop smoke, 1366x768, Chrome headless CDP with SwiftShader software-GL fallback:

| Requested UI level | Runtime `performanceLevel` before/after | Wind play+pan FPS | Avg frame | p95 frame | Max frame | Long frames >50ms | Particle evidence | Result |
|---|---|---:|---:|---:|---:|---:|---|---|
| `low` | `auto` / `auto` | 12.5 | 80.12 ms | 100.10 ms | 116.70 ms | 53 | 241 particles, auto budget | Fails level wiring |
| `medium` | `auto` / `auto` | 13.6 | 73.55 ms | 83.40 ms | 83.50 ms | 57 | 241 particles, auto budget | Fails level wiring |
| `high` | `auto` / `auto` | 11.7 | 85.39 ms | 150.10 ms | 300.00 ms | 50 | 241 particles, auto budget | Fails level wiring |
| `ultra` | `auto` / `auto` | 14.1 | 70.97 ms | 83.40 ms | 100.00 ms | 60 | 241 particles, auto budget | Fails level wiring |

**[SPEC]**
- This run used the no-approval local smoke path available to 04 (`--use-angle=swiftshader`), so the FPS numbers are conservative environment evidence and do not reopen the already accepted GPU-backed desktop Wind performance result.
- The stage-specific blocker is contract wiring: clicking `low`, `medium`, `high`, and `ultra` left the active button at `auto`, and `window.__MAP_CLOUD_WEATHER_DEBUG__.state().performanceLevel` remained `auto` for every sample.
- Particle budget stayed at the `auto` profile for all requested levels (`241` particles, `frameIntervalMs = 33`, `movingFrameIntervalMs = 48`, `movingParticleCount = 0`). Therefore `ultra` did not show the required quality/budget increase in this integrated smoke.
- Static source evidence matches the browser result: `LayerSettingsPanel` defines `performanceLevel` and emits `update:performance-level`, but the current `App.vue` integration does not pass `:performance-level="settings.performanceLevel"` into the settings panel or listen for `@update:performance-level="settings.setPerformanceLevel"`.
- Recommendation: 05 should request changes for the performance-level integration before accepting this stage, even though desktop GPU-backed Wind play+pan performance remains closed from the prior evidence.

**[SPEC]**
Raster and CacheIndex smoke in the same desktop run:

| Area | Evidence | Result |
|---|---|---|
| Radar raster | `rasterOverlay.status = attached`, source `weather-radar-raster-source`, layer `weather-radar-raster`, `hasSource = true`, `hasLayer = true`; weather and particle canvases `display = none`; label map visible; map canvas screenshot data non-empty | Pass |
| Satellite raster | `rasterOverlay.status = attached`, source `weather-satellite-raster-source`, layer `weather-satellite-raster`, `hasSource = true`, `hasLayer = true`; weather and particle canvases `display = none`; label map visible; map canvas screenshot data non-empty | Pass |
| Raster drag recovery | Both raster smoke paths ended with `bodyMoving = false`; map did not blank during the drag sample | Pass |
| Return to grid layers | Switching back to Wind/Temperature restored grid-layer debug state; no active raster source/layer remained in the active debug state | Pass |
| IndexedDB metadata | Browser `indexedDB` was supported; `CacheIndex.set()` wrote a smoke entry visible in database `map-cloud-weather-cache-index`, object store `entries` | Pass |
| Fallback path | Forced async driver read/write failures still produced a sync fallback write and the app debug state remained healthy (`activeLayer = temperature`) | Pass |

**[SPEC]**
Final desktop-only GPU-backed acceptance retest:

| Viewport | Scenario | FPS | Avg frame | p95 frame | Max frame | Validity evidence | Result |
|---|---:|---:|---:|---:|---:|---|---|
| 1366x768 desktop | GPU-backed Wind play + pan sample 1 | 198.6 | 5.04 ms | 5.20 ms | 30.10 ms | `layer = wind`, movingFrames 607, hiddenFrames 607, canvas 1366x768, release `bodyMoving=false` / `mapMoving=false` | Passes 30 FPS and 60 FPS targets |
| 1366x768 desktop | GPU-backed Wind play + pan sample 2 | 197.4 | 5.07 ms | 5.20 ms | 35.00 ms | `layer = wind`, movingFrames 603, hiddenFrames 603, canvas 1366x768, release `bodyMoving=false` / `mapMoving=false` | Passes 30 FPS and 60 FPS targets |

**[SPEC]**
- User acceptance direction changed to desktop web performance only. Mobile is no longer a current acceptance target.
- The GPU-backed desktop run used Chrome `headless=new` with Direct3D11 ANGLE on NVIDIA RTX 4060 Laptop GPU, not SwiftShader.
- Desktop Wind play+pan exceeds both the prior `>=30 FPS` target and a `>=60 FPS` desktop target by a wide margin in the GPU-backed browser environment.
- Desktop performance P1 is closed under the current desktop-only acceptance scope.
- Software-GL / SwiftShader results remain in this document as conservative CI-like risk evidence. They are not treated as the final desktop web acceptance blocker because the target user environment is now GPU-backed desktop browsing.
- Historical mobile evidence is retained below for reference only and is no longer blocking.

**[SPEC]**
PixelRatio runtime-removal retest:

| Viewport | Scenario | FPS | Avg frame | p95 frame | Max frame | Long frames >50ms | Pixel-ratio / state evidence | Result |
|---|---:|---:|---:|---:|---:|---:|---|---|
| 1366x768 desktop | PixelRatio fixed Wind play + pan sample 1 | 26.5 | 37.74 ms | 66.70 ms | 116.70 ms | 14 | main and label map canvases 1366x768, particle count 233 | P1 risk / below 30 FPS |
| 1366x768 desktop | PixelRatio fixed Wind play + pan sample 2 | 27.4 | 36.46 ms | 66.70 ms | 100.00 ms | 10 | main and label map canvases 1366x768, particle count 220 | P1 risk / below 30 FPS |
| 390x844 mobile, DPR 2 | Fifth optimized Wind play + pan sample, retained evidence | 32.0 | 31.23 ms | 50.00 ms | 83.40 ms | 7 | 118 particles, drawing buffer 390x844 | Meets 30 FPS smoke target |

**[SPEC]**
- Removing runtime `map.setPixelRatio()` / `labelMap.setPixelRatio()` cleared the severe 9-10 FPS regression: the two desktop samples recovered to `26.5 FPS` and `27.4 FPS`.
- The multi-second max-frame regression is no longer present. Max frames were `116.70 ms` and `100.00 ms`, versus `3383.20 ms` / `3499.90 ms` in the runtime pixel-ratio candidate.
- MapLibre canvases remained stable at `1366x768` during movement and after release, confirming desktop constructor/runtime path no longer drops to the `0.85` / `0.75` moving canvas sizes in this smoke.
- Drag-state recovery is normal again in the post-release snapshot: `body.map-cloud-map-moving = false`, `mapMoving = false`, and both MapLibre canvases are visible.
- P1 remains open because desktop Wind play+pan is still below the `>=30 FPS` target and below the earlier layer-rail hidden high sample (`29.8 FPS`) / repeat (`29.2 FPS`), but the major pixel-ratio regression is resolved.

**[SPEC]**
MapLibre render-budget pixel-ratio retest:

| Viewport | Scenario | FPS | Avg frame | p95 frame | Max frame | Long frames >50ms | Pixel-ratio / state evidence | Result |
|---|---:|---:|---:|---:|---:|---:|---|---|
| 1366x768 desktop | MapLibre render-budget Wind play + pan sample 1 | 9.2 | 108.59 ms | 66.60 ms | 3383.20 ms | 10 | main map canvas 1161x652, label map canvas 1024x576, particle count 233 | P1 regression risk / below 30 FPS |
| 1366x768 desktop | MapLibre render-budget Wind play + pan sample 2 | 10.0 | 100.01 ms | 66.70 ms | 3499.90 ms | 5 | main map canvas 1161x652, label map canvas 1024x576, particle count 233 | P1 regression risk / below 30 FPS |
| 390x844 mobile, DPR 2 | Fifth optimized Wind play + pan sample, retained evidence | 32.0 | 31.23 ms | 50.00 ms | 83.40 ms | 7 | 118 particles, drawing buffer 390x844 | Meets 30 FPS smoke target |

**[SPEC]**
- The two requested desktop samples did not reach the `>=30 FPS` target. They measured `9.2 FPS` and `10.0 FPS`, both substantially worse than the prior layer-rail hidden samples (`29.8 FPS`, repeat `29.2 FPS`).
- Both samples contained a multi-second max frame (`3383.20 ms` and `3499.90 ms`). This makes the low FPS a release-risk signal for long drag jank, not just a small average-frame regression.
- The MapLibre pixel-ratio path was visible in the moving snapshot: the main map canvas was `1161x652` for a `1366x768` viewport, matching about `0.85`; the hidden label-map canvas was `1024x576`, matching about `0.75`.
- The moving snapshot and post-release snapshot both still reported `body.map-cloud-map-moving = true`, `mapMoving = true`, and weather/particle canvases `display = none`. This suggests the drag-state idle/moveend recovery did not complete inside the 900 ms post-release wait used by the existing smoke method, or the pixel-ratio change introduced a long block that delayed recovery.
- P1 remains open, and this candidate should be treated as a desktop performance/regression risk until the long frame and drag-state recovery behavior are explained or fixed.

**[SPEC]**
Layer-rail hidden repeat sample:

| Viewport | Scenario | FPS | Avg frame | p95 frame | Max frame | Long frames >50ms | Particle / buffer evidence | Result |
|---|---:|---:|---:|---:|---:|---:|---|---|
| 1366x768 desktop | Layer-rail hidden Wind play + pan repeat | 29.2 | 34.21 ms | 66.70 ms | 116.70 ms | 12 | 233 particles, drawing buffer 1366x768 | P1 risk / below 30 FPS |

**[SPEC]**
- This repeat used the same CDP/RAF script and same desktop 1366x768 Wind play+pan path as the prior `29.8 FPS` sample.
- The repeat measured `29.2 FPS`, so the prior `29.8 FPS` should be treated as normal measurement variance rather than stable `>=30 FPS` closure.
- Drag-state evidence remained active: `body.map-cloud-map-moving = true`, layer rail `visibility = hidden`, layer rail `opacity = 0`, and weather/particle canvases `display = none`.
- P1 remains open for desktop Wind play+pan.

**[SPEC]**
Layer-rail hidden drag-state software-GL retest:

| Viewport | Scenario | FPS | Avg frame | p95 frame | Max frame | Long frames >50ms | Particle / buffer evidence | Result |
|---|---:|---:|---:|---:|---:|---:|---|---|
| 1366x768 desktop | Layer-rail hidden Wind play + pan | 29.8 | 33.55 ms | 66.60 ms | 100.00 ms | 10 | 233 particles, drawing buffer 1366x768 | P1 risk / narrowly below 30 FPS |
| 390x844 mobile, DPR 2 | Fifth optimized Wind play + pan sample, retained evidence | 32.0 | 31.23 ms | 50.00 ms | 83.40 ms | 7 | 118 particles, drawing buffer 390x844 | Meets 30 FPS smoke target |

**[SPEC]**
- This was a single desktop retest after the small CSS change that hides the right layer rail during drag.
- Desktop improved from the prior final `29.3 FPS` to `29.8 FPS`, but it still misses the V3.1 `>=30 FPS` target.
- During synthetic pan, debug evidence confirmed `body.map-cloud-map-moving = true`, `.layer-rail`/layer rail `visibility = hidden`, `opacity = 0`, `pointer-events = none`, and weather/particle canvases remained `display = none`.
- Mobile was not rerun by request; the retained fifth mobile sample remains `32.0 FPS`.
- P1 remains open for desktop Wind play+pan. The gap is now only `0.2 FPS` in the available software-GL smoke, but the hard target is not met.

**[SPEC]**
Final 02 UI-chrome drag-state optimization software-GL retest:

| Viewport | Scenario | FPS | Avg frame | p95 frame | Max frame | Long frames >50ms | Particle / buffer evidence | Result |
|---|---:|---:|---:|---:|---:|---:|---|---|
| 1366x768 desktop | Final optimized Wind play + pan | 29.3 | 34.12 ms | 66.70 ms | 100.00 ms | 11 | 233 particles, drawing buffer 1366x768 | P1 risk / narrowly below 30 FPS |
| 390x844 mobile, DPR 2 | Fifth optimized Wind play + pan sample, retained evidence | 32.0 | 31.23 ms | 50.00 ms | 83.40 ms | 7 | 118 particles, drawing buffer 390x844 | Meets 30 FPS smoke target |

**[SPEC]**
- Final desktop smoke improved only slightly over the fifth desktop run from `29.1 FPS` to `29.3 FPS`; it still misses the V3.1 `>=30 FPS` target.
- Mobile was not rerun because desktop did not pass; the fifth mobile sample remains the current retained pass evidence at `32.0 FPS`.
- During synthetic pan, debug evidence confirmed `body.map-cloud-map-moving` was active. Search, settings, legend, and timeline chrome reported `visibility = hidden`, `opacity = 0`, `pointer-events = none`, `box-shadow = none`, `backdrop-filter = none`, and `transition-duration = 0s`.
- The right layer rail remained as a light anchor with `opacity = 0.28`, `pointer-events = none`, `box-shadow = none`, and `backdrop-filter = none`.
- Weather/particle canvases still reported `display = none` during movement and restored after release; `.reference-map-root.visibility = hidden` during movement.
- P1 remains open for desktop Wind play+pan. The final available software-GL smoke is close to target but not over it.

**[SPEC]**
Post-01/02 fifth map-drag body-class and UI-chrome optimization software-GL retest:

| Viewport | Scenario | FPS | Avg frame | p95 frame | Max frame | Long frames >50ms | Particle / buffer evidence | Result |
|---|---:|---:|---:|---:|---:|---:|---|---|
| 1366x768 desktop | Fifth optimized Wind play + pan | 29.1 | 34.42 ms | 66.70 ms | 100.10 ms | 11 | 233 particles, drawing buffer 1366x768 | P1 risk / narrowly below 30 FPS |
| 390x844 mobile, DPR 2 | Fifth optimized Wind play + pan sample | 32.0 | 31.23 ms | 50.00 ms | 83.40 ms | 7 | 118 particles, drawing buffer 390x844 | Meets 30 FPS smoke target |

**[SPEC]**
- Fifth desktop smoke improved over the fourth desktop run from `25.8 FPS` to `29.1 FPS`, but it still misses the V3.1 `>=30 FPS` target.
- Fifth mobile sample remains above target at `32.0 FPS`, so the UI-chrome changes did not drag mobile below the previously accepted `31.3 FPS` pass evidence in this software-GL smoke.
- During synthetic pan, debug evidence confirmed `body.map-cloud-map-moving` was active, `weatherCanvas.display = none`, `particleCanvas.display = none`, `.reference-map-root.visibility = hidden`, and sampled floating UI chrome had `box-shadow = none`. After mouse release, the weather/particle canvases returned to normal and `activeLayer = wind`.
- P1 remains open for desktop Wind play+pan because the accepted target is `>=30 FPS`; however the remaining gap is now narrow in the available smoke environment.

**[SPEC]**
Post-01 fourth desktop pan-path optimization software-GL retest:

| Viewport | Scenario | FPS | Avg frame | p95 frame | Max frame | Long frames >50ms | Particle / buffer evidence | Result |
|---|---:|---:|---:|---:|---:|---:|---|---|
| 1366x768 desktop | Fourth optimized Wind play + pan | 25.8 | 38.74 ms | 83.30 ms | 116.70 ms | 17 | 233 particles, drawing buffer 1366x768 | P1 risk / below 30 FPS |
| 390x844 mobile, DPR 2 | Third optimized Wind play + pan, retained evidence | 31.3 | 32.00 ms | 50.00 ms | 66.60 ms | 3 | 118 particles, drawing buffer 390x844 | Meets 30 FPS smoke target |

**[SPEC]**
- Fourth desktop smoke improved over the third desktop run from `24.4 FPS` to `25.8 FPS`, but it still misses the V3.1 `>=30 FPS` target.
- Mobile was not rerun by request; the prior third-round mobile Wind evidence remains the current accepted smoke datapoint at `31.3 FPS`.
- During synthetic pan, the fourth desktop smoke confirmed `weatherCanvas.display = none` and `particleCanvas.display = none`; after mouse release both returned to `display = block` and `activeLayer = wind`.
- Source inspection confirms the fourth-round label-map hiding hook is present: `WeatherMap.vue` sets `labelMapRoot.value.style.visibility = labelVisibility` on `.reference-map-root`. The FPS script's first selector missed this class during the moving snapshot, so label visibility is recorded as implementation/source evidence rather than RAF JSON evidence.
- P1 remains open for desktop Wind play+pan; the optimization reduced compositor/overlay work but did not close the desktop target.

**[SPEC]**
Post-01 third pan-path optimization software-GL retest:

| Viewport | Scenario | FPS | Avg frame | p95 frame | Max frame | Long frames >50ms | Particle / buffer evidence | Result |
|---|---:|---:|---:|---:|---:|---:|---|---|
| 1366x768 desktop | Third optimized Wind play + pan | 24.4 | 40.98 ms | 83.30 ms | 116.70 ms | 16 | 233 particles, drawing buffer 1366x768 | P1 risk / below 30 FPS |
| 390x844 mobile, DPR 2 | Third optimized Wind play + pan | 31.3 | 32.00 ms | 50.00 ms | 66.60 ms | 3 | 118 particles, drawing buffer 390x844 | Meets 30 FPS smoke target |
| 1366x768 desktop | Temperature scalar control play + pan | 22.5 | 44.36 ms | 116.70 ms | 166.70 ms | 15 | activeLayer confirmed `temperature`, drawing buffer 1366x768 | Scalar control below 30 FPS in this run |
| 390x844 mobile, DPR 2 | Temperature scalar control play + pan | 26.5 | 37.78 ms | 66.60 ms | 100.10 ms | 13 | activeLayer confirmed `temperature`, drawing buffer 390x844 | Scalar control below 30 FPS in this run |

**[SPEC]**
- Compared with the second software-GL retest, third optimized Wind improved from `6.4 FPS` to `24.4 FPS` on desktop and from `14.3 FPS` to `31.3 FPS` on mobile.
- Mobile Wind now meets the `>=30 FPS` smoke target in the available software-GL run; desktop Wind remains below target, so the P1 performance blocker/risk is not fully closed.
- Debug state confirmed the intended third-round budget path: desktop Wind uses `233` particles, mobile Wind uses `118` particles, mobile weather/particle overlay backing store is capped to `390x844`, and `movingParticleCount = 0`.
- During synthetic pan, both weather and particle canvases reported `visibility: hidden`; after mouse release they returned to `visible` and the active layer remained aligned. This is the expected visual tradeoff for the third-round candidate: weather overlay/particles are briefly hidden during movement, then restored after moveend.
- The label-map freeze/re-sync tradeoff was not directly quantified by this RAF script beyond the visual smoke screenshots and overlay restore state; it still needs manual visual acceptance if label movement smoothness is part of final UX sign-off.
- Scalar control results were lower than the first optimized scalar smoke, so the current headless software-GL environment still shows broad pan/play jank. The release decision should rely on the Wind target specifically: mobile passes, desktop remains short.

**[SPEC]**
Post-01 second WindLayer optimization software-GL retest:

| Viewport | Scenario | FPS | Avg frame | p95 frame | Max frame | Long frames >50ms | Particle / buffer evidence | Result |
|---|---:|---:|---:|---:|---:|---:|---|---|
| 1366x768 desktop | Second optimized Wind warm play + pan | 6.4 | 156.66 ms | 200.10 ms | 216.50 ms | 40 | 220 particles, drawing buffer 1366x768 | P1 risk / below 30 FPS |
| 390x844 mobile, DPR 2 | Second optimized Wind warm play + pan | 14.3 | 70.03 ms | 133.30 ms | 150.00 ms | 44 | 110 particles, drawing buffer 390x844 | P1 risk / below 30 FPS |
| 1366x768 desktop | Temperature scalar control play + pan | 13.2 | 75.60 ms | 116.70 ms | 116.80 ms | 49 | scalar control | Below prior scalar smoke |
| 390x844 mobile, DPR 2 | Temperature scalar control play + pan | 22.0 | 45.36 ms | 100.10 ms | 116.70 ms | 40 | scalar control | Below prior scalar smoke |

**[SPEC]**
- The second optimized WindLayer smoke still does not meet the V3.1 target of `>=30 FPS` for wind play+pan.
- The expected second-round budget changes are visible in debug state: desktop Wind uses `220` particles, mobile Wind uses `110` particles, and mobile drawing buffer is capped to `390x844`.
- The second software-GL run is worse than the first post-01 retest (`10.9 FPS` desktop, `20.1 FPS` mobile), so this evidence should be read as "P1 not closed" rather than proof that the code regressed relative to all environments.
- Scalar controls were also lower in the same run, suggesting the local headless smoke environment may have been slower; however Wind still remains below target in all available measurements.

**[SPEC]**
Post-01 WindLayer optimization software-GL retest:

| Viewport | Scenario | FPS | Avg frame | p95 frame | Max frame | Long frames >50ms | Particle / buffer evidence | Result |
|---|---:|---:|---:|---:|---:|---:|---|---|
| 1366x768 desktop | Optimized Wind warm play + pan | 10.9 | 91.91 ms | 133.40 ms | 133.40 ms | 68 | 599 particles, drawing buffer 1366x768 | P1 risk / below 30 FPS |
| 390x844 mobile, DPR 2 | Optimized Wind warm play + pan | 20.1 | 49.86 ms | 100.00 ms | 100.10 ms | 33 | 401 particles, drawing buffer 487x1055 | P1 risk / below 30 FPS |
| 1366x768 desktop | Temperature scalar control play + pan | 42.4 | 23.60 ms | 66.60 ms | 66.70 ms | 21 | scalar control | Acceptable smoke with jank |
| 390x844 mobile, DPR 2 | Temperature scalar control play + pan | 47.0 | 21.29 ms | 50.00 ms | 66.70 ms | 8 | scalar control | Acceptable smoke with jank |

**[SPEC]**
- Compared with the old software-GL warmup baseline, desktop Wind improved from `7.5 FPS` to `10.9 FPS`.
- Compared with the old software-GL warmup baseline, mobile Wind improved from `6.9 FPS` to `20.1 FPS`.
- The optimized WindLayer still does not meet the V3.1 target of `>=30 FPS` for wind play+pan in this smoke environment.
- Mobile backing store improved from the old evidence `780x1688` to `487x1055`, matching the expected DPR cap direction.
- Debug state during optimized retest confirmed `activeLayer = wind`, `animated = true`, and particle counts of `599` desktop / `401` mobile.

**[SPEC]**
Pre-optimization baseline retained for comparison:

| Viewport | Scenario | FPS | Avg frame | p95 frame | Max frame | Long frames >50ms | Result |
|---|---:|---:|---:|---:|---:|---:|---|
| 1366x768 desktop | Wind play + pan | 7.1 | 141.44 ms | 183.30 ms | 183.30 ms | 37 | P1 risk |
| 1366x768 desktop | Temperature scalar play + pan | 39.3 | 25.45 ms | 66.70 ms | 83.40 ms | 23 | Acceptable smoke with jank |
| 390x844 mobile, DPR 2 | Wind play + pan | 6.8 | 147.22 ms | 200.10 ms | 216.70 ms | 36 | P1 risk |
| 390x844 mobile, DPR 2 | Temperature scalar play + pan | 45.1 | 22.20 ms | 66.70 ms | 83.40 ms | 18 | Acceptable smoke with jank |
| 1366x768 desktop | Wind warmup + play + pan | 7.5 | 132.62 ms | 166.70 ms | 200.10 ms | 47 | P1 risk confirmed |
| 390x844 mobile, DPR 2 | Wind warmup + play + pan | 6.9 | 144.96 ms | 183.30 ms | 183.40 ms | 43 | P1 risk confirmed |

**[NOTE]**
Headless Chrome with `--use-angle=swiftshader` is conservative and may understate real GPU performance. After the desktop-only scope change, SwiftShader results are retained as conservative environment risk only, not as the final desktop acceptance gate.

## 3. Build And Bundle Evidence

**[SPEC]**
Latest inspected `dist/assets` output after final verification:

| Asset | Size |
|---|---:|
| `index-Dltq8ygi.js` | 142.09 kB |
| `vendor-j7tdXFLf.js` | 77.66 kB |
| `d3-UG7pYaj3.js` | 4.72 kB |
| `three-Cxg6Zc4F.js` | 511.50 kB |
| `maplibre-B_bea-74.js` | 925.13 kB |
| `maplibre-gl-worker-BFu6eTNh.js` | 470.82 kB |
| `pressureContourWorker-Dl7qRHhC.js` | 5.66 kB |
| `index-D6Luz244.css` | 30.55 kB |
| `maplibre-CByFJQfH.css` | 69.77 kB |

**[SPEC]**
- Entry chunk remains small after manual chunking.
- No unused dependency was found in `package.json`: `@lucide/vue`, `d3-contour`, `maplibre-gl`, `pinia`, `three`, and `vue` all have direct imports in `src/**`.
- `maplibre` and `three` remain large engine chunks by design; further reduction requires source-level dynamic import or renderer lifecycle changes.

## 4. Cleanup Audit

**[SPEC]**
- No project-local `.tmp`, `.bak`, `.old`, `.log`, `.png`, `.jpg`, `.jpeg`, `.webp`, or `.map` files were found outside `node_modules`, `dist`, and `public/weather-data` in the previous cleanup pass.
- `dist/` is a generated build output and should not be treated as source. It was inspected for build evidence and removed after final verification.
- `node_modules/` is local dependency state and should not be included in source delivery archives.
- `D:\CodexShared\map-cloud-*` screenshots/logs/JSON files are evidence artifacts for phase review and were intentionally not deleted.
- Temporary Chrome profile directories from the performance-level smoke were removed after process cleanup:
  - `D:\CodexShared\map-cloud-phase-perf-cache-chrome`
  - `D:\CodexShared\map-cloud-phase-perf-cache-chrome-1786441852260`
- Temporary Chrome profile directory from the performance-level retest was removed after process cleanup:
  - `D:\CodexShared\map-cloud-phase-perf-level-retverify-chrome-1786442641818`
- No source, docs, lockfile, static weather JSON, or required public assets were deleted.

## 5. Release Risk Summary

**[SPEC]**
- Desktop performance P1 is closed for the current desktop-only acceptance scope: GPU-backed desktop Wind play+pan measured `198.6 FPS` and `197.4 FPS`, with valid wind layer, hidden drag-state frames, 1366x768 canvas, and normal release recovery.
- Performance-level integration P1 is closed by targeted retest: `low`/`medium`/`high`/`ultra` all updated the visible active button, settings/runtime debug level, and Wind budget profile.
- Remaining software-GL risk: SwiftShader desktop samples remain below 30 FPS and should be treated as conservative/CI environment risk, not as a blocker for GPU-backed desktop web delivery.
- Mobile performance is no longer a current acceptance target. Historical mobile samples are retained as reference only.
- P1 recommended acceptance: require desktop 1366x768 GPU-backed Wind play+pan to stay above `60 FPS` in the accepted measurement environment, or at minimum above the original `30 FPS` floor.
- CacheIndex IndexedDB metadata and forced async-failure fallback smoke passed.
- P2 not expanded in this pass: Waves, Hurricane, weather tiles, and 3D globe.

## Changelog

**[SPEC]**
- 1.4.0: Added targeted performance-level retest after App/store/UI wiring fix. UI active state, runtime debug level, and Wind budget profile now change for low/medium/high/ultra; recommend Passed for this targeted stage.
- 1.3.0: Added desktop performance-level / CacheIndex smoke. Raster and CacheIndex checks passed, but visible performance-level selector did not propagate beyond `auto`; recommend Changes Requested for this stage.
- 1.2.0: Added desktop-only GPU-backed acceptance retest; desktop Wind play+pan reaches 198.6 / 197.4 FPS, closing desktop performance P1 under the new scope.
- 1.1.0: Added pixelRatio runtime-removal retest; severe 9-10 FPS regression is resolved, but desktop still measures 26.5 / 27.4 FPS and remains below target.
- 1.0.0: Added MapLibre render-budget pixel-ratio retest; desktop samples regressed to 9.2 and 10.0 FPS with multi-second max frames and drag-state recovery still active after release.
- 0.9.0: Added layer-rail hidden repeat sample; repeat measured 29.2 FPS, so desktop Wind remains below target.
- 0.8.0: Added layer-rail hidden drag-state retest; desktop Wind improved to 29.8 FPS but still remains just below 30 FPS.
- 0.7.0: Added final 02 UI-chrome drag-state retest; desktop Wind improved to 29.3 FPS but still remains narrowly below 30 FPS.
- 0.6.0: Added post-01/02 fifth UI-chrome retest; desktop Wind improved to 29.1 FPS but remains narrowly below 30 FPS, mobile sample remains above target.
- 0.5.0: Added post-01 fourth desktop pan-path retest; desktop Wind improved slightly to 25.8 FPS but remains below the 30 FPS target.
- 0.4.0: Added post-01 third pan-path optimization retest; mobile Wind reaches 30 FPS smoke target, desktop Wind improves but remains below target.
- 0.3.0: Added post-01 second WindLayer optimization retest; budgets/DPR cap are visible, but Wind still remains below 30 FPS target.
- 0.2.0: Added post-01 WindLayer optimization retest; Wind improved but remains below 30 FPS target.
- 0.1.0: Initial Phase 3 performance and cleanup evidence.
