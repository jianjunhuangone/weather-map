export const FALLBACK_WEATHER_LABEL = '\u4f30\u7b97\u5929\u6c14'
export const SYNTHETIC_WEATHER_LABEL = '\u5907\u7528\u5929\u6c14'

export function describeWeatherCodeZh(code?: number): string | undefined {
  if (code === undefined) return undefined
  if (code === 0) return '\u6674'
  if ([1, 2].includes(code)) return '\u591a\u4e91'
  if (code === 3) return '\u9634'
  if ([45, 48].includes(code)) return '\u96fe'
  if ([51, 53, 55].includes(code)) return '\u5c0f\u96e8'
  if ([56, 57, 66, 67].includes(code)) return '\u51bb\u96e8'
  if ([61, 63, 65, 80, 81, 82].includes(code)) return '\u964d\u96e8'
  if ([71, 73, 75, 77, 85, 86].includes(code)) return '\u964d\u96ea'
  if ([95, 96, 99].includes(code)) return '\u96f7\u9635\u96e8'
  return '\u672a\u77e5\u5929\u6c14'
}
