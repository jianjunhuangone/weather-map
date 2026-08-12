import type { WeatherRenderContext } from './BaseWeatherLayer'
import { ScalarFieldLayer } from './ScalarFieldLayer'

export class CloudLayer extends ScalarFieldLayer {
  constructor(context: WeatherRenderContext) {
    super('clouds', context)
  }
}

