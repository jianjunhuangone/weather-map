# Cloudflare Pages Deployment Notes

Scope: static Vite build served from Cloudflare Pages.

## Required build settings

- Build command: `pnpm build`
- Build output directory: `dist`
- Vite `base` remains the default `/` for the current Pages root deployment.

## Static routing

Do not add a broad SPA fallback such as `/* /index.html 200` unless the app later adds client-side routes. The current app is a single map entry, and a catch-all fallback can hide missing JSON, worker, or tile metadata requests by returning HTML instead of the requested asset.

The public static data path must stay available as `/weather-data/...`; code builds this path from `import.meta.env.BASE_URL`.

## Headers

`public/_headers` is copied into `dist/_headers` by Vite and is consumed by Cloudflare Pages. It keeps:

- MapLibre workers allowed through `worker-src 'self' blob:`.
- External map/weather providers allowed through `connect-src` and `img-src`.
- Hashed Vite assets cached for one year.
- `/weather-data/*` JSON cached briefly and revalidated.

If Cloudflare Pages still shows a blank map, check the browser console for CSP violations first, then check HTTP status and MIME type for `maplibre-gl-worker*.js`, `/weather-data/regions.json`, OpenFreeMap style/glyph/tile requests, and RainViewer/NASA tile requests.
