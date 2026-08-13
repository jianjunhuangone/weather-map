import { describe, expect, it } from 'vitest'
import { createFallbackPointLocationLabel, resolveNearbyPlaceLabel } from './pointLocationLabel'

describe('point location label fallback', () => {
  it.each([
    [28.682, 115.858, '南昌市 · 江西省'],
    [39.9042, 116.4074, '北京市 · 中国'],
    [31.2304, 121.4737, '上海市 · 中国'],
    [30.082, 108.654, '利川市 · 湖北省'],
    [31.307, 109.496, '奉节县 · 重庆市'],
    [35.681, 139.767, '东京 · 日本'],
    [51.5072, -0.1276, '伦敦 · 英国'],
  ])('resolves nearby clicked locations to local place labels', (lat, lon, expected) => {
    expect(resolveNearbyPlaceLabel(lat, lon)).toBe(expected)
    expect(createFallbackPointLocationLabel(lat, lon)).toBe(expected)
  })

  it('keeps ocean or remote points as coordinate fallback with an area hint', () => {
    const label = createFallbackPointLocationLabel(0, -150)

    expect(label).toContain('附近海域')
    expect(label).toContain('0.000°N')
    expect(label).toContain('150.000°W')
  })

  it('uses regional fallback before raw coordinates for inland points outside city radii', () => {
    expect(createFallbackPointLocationLabel(29.4, 109.9)).toBe('湖北省 · 中国')
  })

  it('uses province-level labels before broad area labels for inland China points', () => {
    expect(createFallbackPointLocationLabel(38.6, 115.2)).toBe('河北省 · 中国')
    expect(createFallbackPointLocationLabel(23.6, 111.5)).toBe('广东省 · 中国')
    expect(createFallbackPointLocationLabel(38.6, 115.2)).not.toContain('华北地区')
    expect(createFallbackPointLocationLabel(23.6, 111.5)).not.toContain('华南地区')
  })
})
