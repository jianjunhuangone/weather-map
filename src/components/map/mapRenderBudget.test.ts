import { describe, expect, it } from 'vitest'
import { mapLibrePixelRatioBudget } from './mapRenderBudget'

describe('MapLibre render budget', () => {
  it('keeps large desktop maps at stable constructor-time pixel ratio', () => {
    expect(mapLibrePixelRatioBudget(1366, 768, 1)).toEqual({
      mapIdle: 1,
      labelIdle: 1,
    })
  })

  it('keeps the mobile DPR path that already meets the pan target', () => {
    expect(mapLibrePixelRatioBudget(390, 844, 2)).toEqual({
      mapIdle: 2,
      labelIdle: 2,
    })
  })
})
