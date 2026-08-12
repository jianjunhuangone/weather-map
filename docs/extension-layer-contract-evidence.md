# Extension Layer Contract Evidence
**Version 0.1.0** - 04 Risk Cleanup - 2026-08-11

## Scope

**[SPEC]**
- Stage scope: planned extension-layer contracts and weather tile merge architecture.
- Source implementation was not changed by 04. This document records validation evidence only.
- Not in scope for this pass: runtime UI activation for Waves/Hurricane, 3D globe, and mobile acceptance.

## Command Evidence

**[SPEC]**
| Command | Result |
|---|---|
| `pnpm test` | Passed: 36 files / 161 tests |
| `pnpm build` | Passed |
| `pnpm test src/api/weatherTiles.test.ts src/api/providers/OpenMeteoMarineProvider.test.ts` | Passed: 2 files / 6 tests |
| `pnpm test src/types/weather.test.ts src/stores/weatherStore.test.ts src/api/RasterOverlayProviders.test.ts src/components/map/WeatherMap.rendering.test.ts` | Passed: 4 files / 36 tests |

## Contract Checks

**[SPEC]**
| Area | Evidence | Result |
|---|---|---|
| Runtime layer union | `WeatherLayerId = GridWeatherVariable | RasterWeatherLayerId`; `PlannedWeatherLayerId` separately includes `waves` and `hurricane`. | Pass |
| Planned Waves | `MARINE_GRID_WEATHER_VARIABLES = ['waves']`; `MarineGridRequest.variable = 'waves'`, `level = 'surface'`, optional `marineVariable = 'wave_height' | 'wave_direction' | 'wave_period'`. | Pass |
| Planned Hurricane | `VECTOR_WEATHER_LAYER_IDS = ['hurricane']`; `TropicalCycloneOverlayMeta` / request types define vector storm metadata without forcing storms into `WeatherGrid`. | Pass |
| Runtime activation guard | `LayerRail` only exposes Wind/Temperature/Rain/Clouds/Pressure plus Radar/Satellite. `settingsStore.activeLayer` remains `WeatherLayerId`, so `waves`/`hurricane` cannot be selected through current UI. | Pass |
| WeatherDataManager caller contract | `getWeatherData(request: GridRequest): Promise<WeatherGrid>` is unchanged; `weatherStore.loadActiveGrid()` calls it only when `isGridWeatherVariable(settings.activeLayer)` is true. | Pass |
| Raster contract | `weatherStore.loadActiveRasterOverlay()` calls `WeatherDataManager.getRasterOverlay({ id: layer })`; raster paths do not request grid data or require grid sampling. | Pass |
| Tile merge scalar/wind | `mergeWeatherGridTiles()` merges scalar `data` and wind `u/v` into a normal `WeatherGrid`; adjacent boundary duplicates use first valid value. | Pass |
| Tile merge errors | Implementation rejects empty tile sets, manifest count mismatch, identity mismatch, shape mismatch, and mixed scalar/wind tile sets. Current unit tests cover scalar merge, wind merge, duplicate boundaries, and identity mismatch; other rejection paths are statically confirmed and should get follow-up tests before runtime tile ingestion. | Pass with test-gap note |
| Marine parser | `OpenMeteoMarineProvider` requests official no-key Open-Meteo Marine fields `wave_height,wave_direction,wave_period`; parser throws when `wave_height` is missing and marks samples as `forecast-api`, `isSynthetic: false`. | Pass |

## Documentation Check

**[SPEC]**
- `docs/weather-data-source-contract.md` states Waves are planned marine scalar grids, Hurricanes are planned vector/storm overlays, and tile merge must preserve the existing `WeatherDataManager.getWeatherData()` caller contract.
- The same document explicitly states `waves` is not added to the current active `WeatherLayerId` runtime union and 03 does not register waves in `WeatherDataManager`.
- `docs/integration-checklist.md` records this as a contract/architecture stage rather than runtime activation.
- `docs/phase-plan.md` was updated to distinguish implemented tile-merge helper architecture from later runtime tile ingestion.

## Cleanup

**[SPEC]**
- No temporary smoke script was written to the repo.
- Generated `dist/` was produced by `pnpm build` for evidence and removed after verification.
- `node_modules/` remains local dependency state and should not be included in source delivery archives.
- No source, lockfile, static weather JSON, or required public assets were deleted.

## Recommendation

**[SPEC]**
04 recommendation: Passed for this contract/architecture stage.

Residual risk: before a future runtime tile-ingestion phase, add explicit tests for `mergeWeatherGridTiles()` empty input, manifest count/shape mismatch, and mixed scalar/wind rejection. This is not blocking for the current non-runtime contract pass.
