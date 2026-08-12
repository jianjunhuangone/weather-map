# UI/Data/Render Fix Smoke Evidence

Date: 2026-08-12
Owner: 04 risk cleanup / performance dependency and garbage collection
Scope: desktop web only, 1366x768, targeted validation for the latest UI copy, layer rail, Waves data truthfulness, Wind particle clarity, Rain glyph contract, and raster regression.

## Skills Used

- `frontend-skill`: desktop UI/browser smoke and visual evidence.
- `code-review-excellence`: severity-oriented validation and regression risk call.
- `safe-disk-cleanup`: conservative cleanup boundaries for `dist/` and temporary Chrome profile artifacts.

## Command Results

- `pnpm test`: passed, 40 files / 197 tests.
- `pnpm build`: passed. Output split across `index`, `vendor`, `three`, and `maplibre` chunks; no Vite large chunk warning.

## Static Checks

- `src/components`, `src/App.vue`, and `src/stores` were scanned for known mojibake fragments with tests excluded; no production hits.
- Positive source scan found Chinese copy for the status chip and right rail, including `风场 · GFS · 地面`, `气象雷达`, `卫星`, `风`, `雨`, `温度`, `云`, and `海浪`.
- Component/API tests cover Waves unavailable/noData protection, Open-Meteo Marine waves routing, rejection of synthetic Waves fabrication, and rain glyph threshold behavior.

## Browser Smoke

Evidence files:

- `D:\CodexShared\map-cloud-ui-data-render-fix-smoke.json`
- `D:\CodexShared\map-cloud-ui-fix-wind-1366x768.png`
- `D:\CodexShared\map-cloud-ui-fix-rain-1366x768.png`
- `D:\CodexShared\map-cloud-ui-fix-waves-1366x768.png`
- `D:\CodexShared\map-cloud-ui-fix-radar-1366x768.png`

| Area | Result | Evidence |
| --- | --- | --- |
| Chinese UI/status | Passed | DOM status decoded as `风场 · GFS · 地面`; source scan confirms production Chinese strings. PowerShell display may mojibake UTF-8 output, but code point check matched real Chinese. |
| Right rail implemented layers | Passed | Browser DOM showed exactly seven visible buttons: `气象雷达`, `卫星`, `风`, `雨`, `温度`, `云`, `海浪`. |
| UI not disappearing | Passed | Screenshots show search, settings, legend, timeline, right rail, status chip, and map remain visible. |
| Wind clarity | Passed | Wind layer active, animated, 220 particles in auto budget; particle canvas alpha sample was non-zero and screenshot shows visible wind traces without hiding map labels. |
| Rain visual | Passed with evidence caveat | Screenshot shows rain color-field regions. Browser alpha sampler caught `0` rain particle pixels because the sampled debug state was still loading, so runtime glyph visibility relies on passed `ScalarFieldLayer` / `scalarParticles` tests that assert `rain-streak` drawing and the `> 0.2 mm/h` threshold. |
| Waves ocean value | Passed | Browser click over ocean produced `2.7 m` wave-height picker and legend sample; Waves layer used a real texture and animated wave particles. |
| Waves land/noData | Passed by static/test contract; browser click not conclusive | Current smoke's second attempted land click was blocked by the already-open point detail surface and did not change the picker coordinate. Passed tests cover land/missing/noData and UI hiding of unavailable/synthetic numeric values. |
| Radar/Satellite regression | Passed | Radar and Satellite attached MapLibre raster source/layer (`hasSource=true`, `hasLayer=true`) and weather/particle canvases were `display:none`; overlay debug remained non-animated for raster layers. |
| Temperature regression | Passed | Temperature switched back to grid overlay without raster residue; the sampled state was still loading, but no crash/blank/regression was observed. |

## Cleanup

- Removed project `dist/` after build evidence was recorded.
- Stopped the temporary Vite dev server on port `5188`.
- Stopped the temporary Chrome instances using `D:\CodexShared\map-cloud-ui-fix-chrome-profile` / remote debugging port `9248`.
- Removed `D:\CodexShared\map-cloud-ui-fix-chrome-profile`.
- Kept `D:\CodexShared\map-cloud-ui-fix-*.png` and `D:\CodexShared\map-cloud-ui-data-render-fix-smoke.json` as review evidence.

## Recommendation

Passed for this desktop targeted validation. Residual evidence notes: if 05 wants stricter visual proof, ask 01/02/03 for a deterministic smoke hook or scripted fixture that selects a known land/ocean Waves coordinate and a known rainy pixel after grid load; current tests already cover those contracts.
