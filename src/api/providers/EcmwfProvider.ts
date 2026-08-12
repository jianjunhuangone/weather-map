import { OpenMeteoProvider } from './OpenMeteoProvider'

export class EcmwfProvider extends OpenMeteoProvider {
  constructor() {
    super({
      id: 'ecmwf',
      providerName: 'Open-Meteo-backed MVP Forecast Grid (ECMWF adapter, not official ECMWF ingest)',
    })
  }
}
