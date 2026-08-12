import { OpenMeteoProvider } from './OpenMeteoProvider'

export class NoaaProvider extends OpenMeteoProvider {
  constructor() {
    super({
      id: 'noaa',
      providerName: 'Open-Meteo-backed MVP Forecast Grid (GFS adapter, not official NOAA GFS ingest)',
    })
  }
}
