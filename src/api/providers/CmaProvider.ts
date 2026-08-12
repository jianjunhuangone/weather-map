import { OpenMeteoProvider } from './OpenMeteoProvider'

export class CmaProvider extends OpenMeteoProvider {
  constructor() {
    super({
      id: 'cma',
      providerName: 'Open-Meteo-backed MVP Forecast Grid (CMA adapter, not official CMA ingest)',
    })
  }
}
