# Waves Layer Smoke Evidence
**Version 0.1.0** - 04 Risk Cleanup - 2026-08-11

## Scope

**[SPEC]**
- Stage scope: desktop Waves runtime grid layer validation.
- Source implementation was not changed by 04. This document records validation evidence only.
- Not in scope: mobile acceptance, 3D globe, or Hurricane runtime activation.

## Command Evidence

**[SPEC]**
| Command | Result |
|---|---|
| `pnpm test` | Passed: 38 files / 182 tests |
| `pnpm build` | Passed |

Build output inspected:

| Asset | Size |
|---|---:|
| `index-DS9ZVMsF.js` | 149.84 kB |
| `vendor-f6hUgWpW.js` | 77.86 kB |
| `three-Cxg6Zc4F.js` | 511.50 kB |
| `maplibre-B_bea-74.js` | 925.13 kB |

## Browser Smoke

**[SPEC]**
Artifacts:

- `D:\CodexShared\map-cloud-waves-desktop-smoke.json`
- `D:\CodexShared\map-cloud-waves-desktop-picker-regression-smoke.json`
- `D:\CodexShared\map-cloud-waves-desktop-1366x768.png`

Desktop smoke: Chrome headless CDP, 1366x768, local Vite server, SwiftShader fallback path.

| Requirement | Evidence | Result |
|---|---|---|
| Waves is selectable | Layer rail active button index `5`, text `浪`, `activeLayer = waves`; WeatherOverlay debug layer id `waves`, visible meshes `3`, texture `144x72`. | Pass |
| Chinese UI / legend visible | Legend text contained `波浪`, `m`, `浪高色标`, ticks `0 1 2 4 6 9 12`. | Pass |
| Not blank | Weather overlay debug visible; particle canvas readable with alpha/color samples; screenshot captured. | Pass |
| Low vs ultra density | Low particle canvas sampled alpha `1156`, distinct colors `107`; Ultra sampled alpha `3067`, distinct colors `146`; runtime `performanceLevel` changed `low` -> `ultra`. | Pass |
| Regression to atmospheric layers | Switching back to Wind/Temperature/Rain/Clouds/Pressure set active debug layer correctly and cleared active raster overlay. | Pass |
| Raster regression | Radar and Satellite attached raster source/layer and kept weather/particle canvases `display = none`, with overlay animation false. | Pass |

## Blocking Findings

**[SPEC]**
| Finding | Evidence | Owner |
|---|---|---|
| Waves data fell back to synthetic demo grid in smoke, but visible UI still presented it as live/current layer sampling. | Runtime meta after selecting Waves: `provider = Emergency Global Demo Grid`, `dataSource = synthetic`, `isSynthetic = true`. Visible legend/status still showed `实时色标`; Picker after click showed `当前图层采样 1.5 m 浪高` without fallback/synthetic warning. | 03 data semantics + 02 UI source labeling |
| Land/noData semantics failed: land coordinates returned numeric wave heights instead of unavailable/noData. | Grid stats: `valid = 10368`, `noData = 0`. Static samples: `africaLand = 0.1 m`, `chinaLand = 2.0 m`, `europeLand = 1.4 m`. Real click at approx lon `7.04`, lat `-17.32` displayed `1.5 m` in Picker. | 03 marine grid provider / fallback semantics |
| Picker unavailable state is not reachable for noData because noData samples are not preserved as unavailable samples. | `sampleGrid()` returns `null` for noData; App renders `WeatherPicker` only when `weather.sample` exists. The component contains `暂无海浪数据` handling, but current smoke produced numeric synthetic samples everywhere instead of an unavailable Picker state. | 03 sample semantics + 02 picker integration |

## Recommendation

**[SPEC]**
04 recommendation: Changes Requested.

Required before 05 pass:

- If Open-Meteo Marine fails, Waves UI/metadata must clearly show fallback/synthetic or unavailable state, not live/current forecast sampling.
- Land and missing marine cells must remain `noData`/unavailable for Waves; they must not receive synthetic or nearest-sea numeric wave heights.
- Clicking a land/noData point should show `暂无海浪数据` or an equivalent Chinese unavailable readout, not a fabricated `x.x m` value.

## Cleanup

**[SPEC]**
- Generated `dist/` was produced by `pnpm build` for evidence and removed after verification.
- Temporary Chrome profile directories removed:
  - `D:\CodexShared\map-cloud-waves-picker-chrome-1786445012088`
  - `D:\CodexShared\map-cloud-waves-smoke-chrome-1786444889519`
- No temporary smoke script was written to the repo.
- Evidence JSON and screenshot in `D:\CodexShared` were retained for phase review.
