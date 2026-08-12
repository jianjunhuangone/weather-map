import { describe, expect, it } from 'vitest'
import type { Region } from '../types/weather'
import { RegionResolver } from './RegionResolver'

const regions: Region[] = [
  {
    regionKey: 'cn_jiangxi_nanchang',
    name: 'Nanchang',
    country: 'CN',
    province: 'Jiangxi',
    bbox: [115.27, 28.1, 116.58, 29.11],
    lat: 28.682,
    lon: 115.858,
  },
]

describe('RegionResolver', () => {
  it('does not expand a map-center lookup to the nearest region', () => {
    const resolved = RegionResolver.resolveMapCenter(114.2, 28.68, regions)

    expect(resolved).toBeNull()
  })

  it('can resolve a click to a nearby region when direct bbox matching misses', () => {
    const resolved = RegionResolver.resolveClick(114.2, 28.68, regions)

    expect(resolved?.regionKey).toBe('cn_jiangxi_nanchang')
  })

  it('resolves explicit region selection by stable regionKey only', () => {
    const resolved = RegionResolver.resolveExplicitRegion('cn_jiangxi_nanchang', regions)

    expect(resolved?.name).toBe('Nanchang')
  })
})
