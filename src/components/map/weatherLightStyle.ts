import type { SourceSpecification, StyleSpecification } from 'maplibre-gl'

export const PRIMARY_OPENFREEMAP_STYLE = 'https://tiles.openfreemap.org/styles/bright'

const LOCAL_NAME_FIELD = [
  'coalesce',
  ['get', 'name:zh'],
  ['get', 'name'],
  ['get', 'name_en'],
  ['get', 'name:latin'],
  ['get', 'name:nonlatin'],
]

const OSM_RASTER_SOURCE: SourceSpecification = {
  type: 'raster',
  tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
  tileSize: 256,
  attribution: '© OpenStreetMap contributors',
}

const OSM_RASTER_LAYER = {
  id: 'openstreetmap-raster-reference',
  type: 'raster',
  source: 'openstreetmap',
  paint: {
    'raster-opacity': 0.58,
    'raster-saturation': -0.22,
    'raster-contrast': -0.08,
    'raster-brightness-min': 0.08,
    'raster-brightness-max': 0.94,
  },
} as const

export async function loadPrimaryOpenFreeMapStyle(): Promise<StyleSpecification | string> {
  try {
    const response = await fetch(PRIMARY_OPENFREEMAP_STYLE, { cache: 'force-cache' })
    if (!response.ok) throw new Error(`OpenFreeMap bright style failed: ${response.status}`)
    return withRasterReference(preferLocalLabels(ensureAbsoluteStyleResourceUrls((await response.json()) as StyleSpecification, PRIMARY_OPENFREEMAP_STYLE)))
  } catch {
    return PRIMARY_OPENFREEMAP_STYLE
  }
}

export function ensureAbsoluteStyleResourceUrls(style: StyleSpecification, baseUrl: string): StyleSpecification {
  return {
    ...style,
    sprite: typeof style.sprite === 'string' ? absoluteStyleUrl(style.sprite, baseUrl) : style.sprite,
    glyphs: style.glyphs ? absoluteStyleUrl(style.glyphs, baseUrl) : style.glyphs,
    sources: Object.fromEntries(
      Object.entries(style.sources).map(([id, source]) => [
        id,
        ensureAbsoluteSourceUrls(source as SourceSpecification, baseUrl),
      ]),
    ) as StyleSpecification['sources'],
  }
}

export const weatherLightStyle: StyleSpecification = {
  version: 8,
  sprite: 'https://tiles.openfreemap.org/sprites/ofm_f384/ofm',
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: {
    openstreetmap: OSM_RASTER_SOURCE,
    openmaptiles: {
      type: 'vector',
      url: 'https://tiles.openfreemap.org/planet',
    },
  },
  layers: [
    {
      id: 'weather-background',
      type: 'background',
      paint: {
        'background-color': '#eef3f6',
      },
    },
    OSM_RASTER_LAYER,
    {
      id: 'water',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'water',
      filter: ['all', ['match', ['geometry-type'], ['MultiPolygon', 'Polygon'], true, false], ['!=', ['get', 'brunnel'], 'tunnel']],
      paint: {
        'fill-antialias': false,
        'fill-color': '#cfe3ee',
      },
    },
    {
      id: 'landcover-ice',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landcover',
      filter: ['match', ['get', 'subclass'], ['glacier', 'ice_shelf'], true, false],
      paint: {
        'fill-color': '#f7fbfd',
        'fill-opacity': ['interpolate', ['linear'], ['zoom'], 0, 0.72, 8, 0.48],
      },
    },
    {
      id: 'landcover-wood',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landcover',
      minzoom: 5,
      filter: ['==', ['get', 'class'], 'wood'],
      paint: {
        'fill-color': '#d8ead4',
        'fill-opacity': ['interpolate', ['linear'], ['zoom'], 5, 0.22, 11, 0.44],
      },
    },
    {
      id: 'landuse-residential',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landuse',
      minzoom: 7,
      filter: ['==', ['get', 'class'], 'residential'],
      paint: {
        'fill-color': '#e7ebee',
        'fill-opacity': ['interpolate', ['linear'], ['zoom'], 7, 0.18, 12, 0.42],
      },
    },
    {
      id: 'park',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'park',
      minzoom: 7,
      paint: {
        'fill-color': '#cfe8cd',
        'fill-opacity': 0.48,
      },
    },
    {
      id: 'waterway',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'waterway',
      minzoom: 6,
      filter: ['match', ['geometry-type'], ['LineString', 'MultiLineString'], true, false],
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
      },
      paint: {
        'line-color': '#9ec9dc',
        'line-width': ['interpolate', ['exponential', 1.2], ['zoom'], 6, 0.35, 14, 2.4],
      },
    },
    {
      id: 'boundary-state',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'boundary',
      minzoom: 3,
      filter: ['all', ['==', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]],
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
      },
      paint: {
        'line-color': 'rgba(104, 132, 150, 0.48)',
        'line-dasharray': [2, 2],
        'line-width': ['interpolate', ['linear'], ['zoom'], 3, 0.45, 8, 1.1],
      },
    },
    {
      id: 'boundary-country',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'boundary',
      filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1], ['!', ['has', 'claimed_by']]],
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
      },
      paint: {
        'line-color': 'rgba(83, 111, 128, 0.72)',
        'line-width': ['interpolate', ['linear'], ['zoom'], 1, 0.7, 5, 1.1, 9, 1.8],
      },
    },
    {
      id: 'road-major',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      minzoom: 5,
      filter: ['all', ['match', ['geometry-type'], ['LineString', 'MultiLineString'], true, false], ['match', ['get', 'class'], ['motorway', 'trunk', 'primary', 'secondary', 'tertiary'], true, false]],
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
      },
      paint: {
        'line-color': ['interpolate', ['linear'], ['zoom'], 5, 'rgba(155, 169, 176, 0.32)', 10, 'rgba(138, 154, 164, 0.50)'],
        'line-width': ['interpolate', ['exponential', 1.25], ['zoom'], 5, 0.45, 10, 1.5, 14, 4],
      },
    },
    {
      id: 'road-minor',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      minzoom: 11,
      filter: ['all', ['match', ['geometry-type'], ['LineString', 'MultiLineString'], true, false], ['match', ['get', 'class'], ['minor', 'service', 'track'], true, false]],
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
      },
      paint: {
        'line-color': 'rgba(150, 160, 166, 0.34)',
        'line-width': ['interpolate', ['exponential', 1.25], ['zoom'], 11, 0.45, 15, 2.4],
      },
    },
    {
      id: 'water-label',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'water_name',
      minzoom: 3,
      filter: ['match', ['geometry-type'], ['LineString', 'MultiLineString', 'MultiPoint', 'Point'], true, false],
      layout: {
        'symbol-placement': ['case', ['match', ['geometry-type'], ['LineString', 'MultiLineString'], true, false], 'line', 'point'],
        'text-field': ['coalesce', ['get', 'name:zh'], ['get', 'name'], ['get', 'name_en']],
        'text-font': ['Noto Sans Italic'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 3, 10, 8, 13],
      },
      paint: {
        'text-color': 'rgba(72, 123, 150, 0.82)',
        'text-halo-color': 'rgba(244, 249, 251, 0.86)',
        'text-halo-width': 1.1,
      },
    },
    {
      id: 'place-local',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'place',
      minzoom: 5,
      filter: ['all', ['match', ['geometry-type'], ['MultiPoint', 'Point'], true, false], ['match', ['get', 'class'], ['city', 'town', 'village', 'state'], true, false]],
      layout: {
        'text-field': ['coalesce', ['get', 'name:zh'], ['get', 'name'], ['get', 'name_en']],
        'text-font': ['Noto Sans Regular'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 5, 10, 10, 13],
        'text-transform': 'uppercase',
      },
      paint: {
        'text-color': 'rgba(56, 70, 80, 0.86)',
        'text-halo-color': 'rgba(246, 249, 250, 0.92)',
        'text-halo-width': 1.2,
      },
    },
    {
      id: 'place-country',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'place',
      maxzoom: 7,
      filter: ['all', ['match', ['geometry-type'], ['MultiPoint', 'Point'], true, false], ['match', ['get', 'class'], ['country', 'continent'], true, false]],
      layout: {
        'text-field': ['coalesce', ['get', 'name:zh'], ['get', 'name'], ['get', 'name_en']],
        'text-font': ['Noto Sans Regular'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 1, 10, 5, 14],
        'text-transform': 'uppercase',
      },
      paint: {
        'text-color': 'rgba(67, 82, 92, 0.78)',
        'text-halo-color': 'rgba(247, 250, 251, 0.94)',
        'text-halo-width': 1.4,
      },
    },
  ],
}

export const weatherBlankStyle: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [
    {
      id: 'weather-background',
      type: 'background',
      paint: {
        'background-color': '#eef3f6',
      },
    },
  ],
}

export const OPENFREEMAP_STYLE_FALLBACKS: Array<string | StyleSpecification> = [
  'https://tiles.openfreemap.org/styles/positron',
  'https://tiles.openfreemap.org/styles/liberty',
  weatherLightStyle,
]

export function createReferenceOverlayStyle(style: StyleSpecification): StyleSpecification {
  return {
    ...style,
    layers: [
      {
        id: 'weather-reference-background',
        type: 'background',
        paint: {
          'background-color': 'rgba(255, 255, 255, 0)',
        },
      },
      ...style.layers
        .filter((layer) => isReferenceLayer(layer))
        .map((layer) => strengthenReferenceLayer(layer)),
    ],
  }
}

function preferLocalLabels(style: StyleSpecification): StyleSpecification {
  return {
    ...style,
    layers: style.layers.map((layer) => {
      if (layer.type !== 'symbol' || !layer.layout) return layer

      const layout = layer.layout as Record<string, unknown>
      const textField = layout['text-field']
      if (!textField || !containsNameField(textField)) return layer

      return {
        ...layer,
        layout: {
          ...layout,
          'text-field': LOCAL_NAME_FIELD,
        },
      } as typeof layer
    }),
  }
}

function withRasterReference(style: StyleSpecification): StyleSpecification {
  if (style.sources.openstreetmap) return style

  const firstNonBackgroundIndex = style.layers.findIndex((layer) => layer.type !== 'background')
  const insertIndex = firstNonBackgroundIndex === -1 ? style.layers.length : firstNonBackgroundIndex
  const layers = [...style.layers]
  layers.splice(insertIndex, 0, OSM_RASTER_LAYER)

  return {
    ...style,
    sources: {
      openstreetmap: OSM_RASTER_SOURCE,
      ...style.sources,
    },
    layers,
  }
}

function ensureAbsoluteSourceUrls(source: SourceSpecification, baseUrl: string): SourceSpecification {
  const record = source as SourceSpecification & { url?: string; tiles?: string[] }
  return {
    ...record,
    url: record.url ? absoluteStyleUrl(record.url, baseUrl) : record.url,
    tiles: record.tiles?.map((tile) => absoluteStyleUrl(tile, baseUrl)),
  } as SourceSpecification
}

function absoluteStyleUrl(value: string, baseUrl: string): string {
  if (/^(?:https?:)?\/\//i.test(value) || value.startsWith('mapbox://')) return value
  return new URL(value, baseUrl)
    .toString()
    .replaceAll('%7B', '{')
    .replaceAll('%7D', '}')
}

function containsNameField(value: unknown): boolean {
  const serialized = JSON.stringify(value)
  return typeof serialized === 'string' && serialized.includes('name')
}

function isReferenceLayer(layer: StyleSpecification['layers'][number]): boolean {
  if (layer.type === 'symbol') {
    const layout = layer.layout as Record<string, unknown> | undefined
    return Boolean(layout?.['text-field'] && containsNameField(layout['text-field']))
  }

  if (layer.type !== 'line') return false

  const id = layer.id.toLowerCase()
  return id.includes('boundary') || id.includes('border') || id.includes('coast') || id.includes('waterway')
}

function strengthenReferenceLayer(layer: StyleSpecification['layers'][number]): StyleSpecification['layers'][number] {
  if (layer.type === 'symbol') {
    const layout = layer.layout as Record<string, unknown> | undefined
    const paint = layer.paint as Record<string, unknown> | undefined
    return {
      ...layer,
      layout: {
        ...layout,
        'text-field': LOCAL_NAME_FIELD,
      },
      paint: {
        ...paint,
        'text-opacity': 1,
        'text-color': 'rgba(38, 49, 60, 0.92)',
        'text-halo-color': 'rgba(255, 255, 255, 0.96)',
        'text-halo-width': 1.45,
      },
    } as typeof layer
  }

  if (layer.type === 'line') {
    const paint = layer.paint as Record<string, unknown> | undefined
    return {
      ...layer,
      paint: {
        ...paint,
        'line-opacity': 0.78,
        'line-color': 'rgba(82, 105, 122, 0.76)',
      },
    } as typeof layer
  }

  return layer
}
