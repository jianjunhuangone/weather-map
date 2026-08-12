import { describe, expect, it } from 'vitest'
import { createDataKey, dataKeyToPath } from './dataKey'

describe('data keys', () => {
  it('creates stable weather data identity keys', () => {
    const key = createDataKey({
      regionKey: 'cn_jiangxi_nanchang',
      model: 'gfs',
      variable: 'wind',
      level: 'surface',
      forecastTime: '2026-08-08T12:00:00Z',
    })

    expect(key).toBe('cn_jiangxi_nanchang:gfs:wind:surface:20260808T120000')
    expect(dataKeyToPath(key)).toBe('cn_jiangxi_nanchang/gfs/wind/surface/20260808T120000.json')
  })
})

