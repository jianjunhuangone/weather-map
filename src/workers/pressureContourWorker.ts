import type { WeatherGridMeta } from '../types/weather'
import { createPressureContourGeoJson } from '../weather/core/pressureContours'

interface PressureContourRequest {
  id: number
  data: number[]
  meta: WeatherGridMeta
  interval: number
}

self.addEventListener('message', (event: MessageEvent<PressureContourRequest>) => {
  const { id, data, meta, interval } = event.data

  self.postMessage({
    id,
    geojson: createPressureContourGeoJson(data, meta, interval),
  })
})
