# Point Weather Forecast Contract

## Purpose

`PointWeather` is the clicked-location forecast payload. It now carries the existing current conditions plus optional meteogram-ready arrays:

- `dailyForecast`: seven daily rows for max/min temperature and precipitation status.
- `hourlyTrend`: compact morning/noon/evening samples for trend bars.

Both arrays are optional so existing UI code can continue reading current weather fields without a breaking migration.

## Daily Fields

Each `PointWeatherDailyForecast` item uses these units:

- `date`: provider date as `YYYY-MM-DD`.
- `temperatureMax`: Celsius.
- `temperatureMin`: Celsius.
- `precipitationProbability`: percent, from Open-Meteo `precipitation_probability_max`.
- `precipitationAmount`: millimeters, from Open-Meteo `precipitation_sum`.
- `rainAmount`: millimeters, from Open-Meteo `rain_sum` when available.
- `weatherCode` / `weatherLabel`: Open-Meteo weather code and Chinese description.
- `hasRain`: true when precipitation/rain amount is greater than `0.1 mm`, probability is at least `50%`, or the weather code indicates rain/snow/thunder.
- `dataSource` / `isSynthetic`: source marker for this daily row.
- `timezone` / `timezoneAbbreviation` / `utcOffsetSeconds`: provider timezone metadata for local dates. For real Open-Meteo point forecasts this comes from `timezone=auto`.

## Hourly Trend Fields

`PointWeatherHourlyTrend` samples are intentionally coarse:

- `period`: `morning`, `noon`, or `evening`.
- `time`: forecast valid time in ISO format.
- `temperature`: Celsius.
- `precipitationProbability`: percent.
- `precipitationAmount` and `rainAmount`: millimeters for the sampled hour.
- `weatherCode` / `weatherLabel`: Chinese weather condition label.
- `dataSource` / `isSynthetic`: source marker for this hourly sample.
- `timezone` / `timezoneAbbreviation` / `utcOffsetSeconds`: timezone metadata for the local morning/noon/evening sample.

## Source And Fallback Rules

- Open-Meteo success with complete daily max/min arrays returns `dailyForecast[*].dataSource = 'forecast-api'` and `isSynthetic = false`.
- Open-Meteo point forecasts request `timezone=auto`, so daily dates and morning/noon/evening hourly trends follow the clicked coordinate's local timezone.
- If Open-Meteo current conditions succeed but daily/hourly trend fields are missing, only the affected trend arrays fall back to synthetic entries. The top-level point payload still keeps `dataSource = 'forecast-api'`.
- If the point API fails, `WeatherDataManager.getFallbackPointWeather()` returns a coordinate-labelled synthetic point payload with synthetic daily and hourly trends. Its timezone is marked as `estimated-from-longitude`, not as a real provider timezone.
- `PointWeather.name` remains the clicked point display name and must not be replaced with `region.name`.

## UI Copy

Recommended Chinese labels for 02:

- Section title: `7天预报`
- Daily high/low: `最高` / `最低`
- Rain flag: `有雨` when `hasRain` is true, otherwise `无明显降雨`
- Probability: `降水概率`
- Amount: `降水量`
- Hourly trend labels: `早` / `午` / `晚`
- Source chip for real data: `真实预报`
- Source chip for trend fallback: `估算趋势`
