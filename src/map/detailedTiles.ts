import type { LayerSpecification, Map as MapLibreMap, SourceSpecification, StyleSpecification } from 'maplibre-gl'

/** OpenFreeMap styles for the optional detailed map (free, no key, no account). */
const STYLE_URLS = {
  light: 'https://tiles.openfreemap.org/styles/positron',
  dark: 'https://tiles.openfreemap.org/styles/dark',
}
const PREFIX = 'ofm-'
/** Our own base layers that the tiles replace while the detailed map is on. */
const OUTLINE_BASE = ['countries', 'country-borders', 'states', 'states-coast', 'lakes', 'cities-major', 'cities-mid', 'cities-minor']
/** The tiles go under everything that's yours: state shading, parks, routes and pins. */
const INSERT_BEFORE = 'states-visited'

const styles = new Map<string, Promise<StyleSpecification>>()
const fetchStyle = (theme: 'light' | 'dark') => {
  if (!styles.has(theme))
    styles.set(
      theme,
      fetch(STYLE_URLS[theme]).then((r) => {
        if (!r.ok) throw new Error(`OpenFreeMap returned ${r.status}`)
        return r.json() as Promise<StyleSpecification>
      }),
    )
  return styles.get(theme)!.catch((e) => {
    styles.delete(theme)
    throw e
  })
}

/**
 * A label in English: the place's English name, else its name in Latin letters. OpenFreeMap's own
 * labels add the local script (Tokyo / 東京) whenever a name has one.
 */
export const ENGLISH_NAME = ['coalesce', ['get', 'name:en'], ['get', 'name_en'], ['get', 'name:latin']]

/** A label layer showing English names only: one built from a place's name gets ENGLISH_NAME; others (road numbers) stay as they are. */
export function inEnglish<T extends { type: string; layout?: Record<string, unknown> }>(layer: T): T {
  const text = layer.layout?.['text-field']
  if (layer.type !== 'symbol' || !text || !/"name/.test(JSON.stringify(text))) return layer
  return { ...layer, layout: { ...layer.layout, 'text-field': ENGLISH_NAME } }
}

/**
 * Puts OpenFreeMap's streets, terrain and labels (in English) under your layers. Its fonts are the
 * same Noto Sans the app bundles; its icon sprite isn't loaded, so icons are dropped and their
 * labels kept.
 */
export async function showDetailed(map: MapLibreMap, theme: 'light' | 'dark'): Promise<void> {
  const style = await fetchStyle(theme)
  hideDetailed(map)
  for (const [id, source] of Object.entries(style.sources)) map.addSource(PREFIX + id, source as SourceSpecification)
  for (const layer of style.layers) {
    if (layer.type === 'symbol' && /shield/.test(layer.id)) continue
    // Labels in English only.
    const copy = inEnglish({ ...layer, id: PREFIX + layer.id } as LayerSpecification & { source?: string; layout?: Record<string, unknown> })
    if ('source' in layer && typeof layer.source === 'string') copy.source = PREFIX + layer.source
    if (copy.type === 'symbol' && copy.layout && 'icon-image' in copy.layout) {
      const { 'icon-image': _icon, ...layout } = copy.layout
      copy.layout = layout
    }
    map.addLayer(copy as LayerSpecification, INSERT_BEFORE)
  }
  for (const id of OUTLINE_BASE) map.setLayoutProperty(id, 'visibility', 'none')
  map.setPaintProperty('states-visited', 'fill-opacity', 0.45)
}

/** Back to the bundled outline map. */
export function hideDetailed(map: MapLibreMap): void {
  const style = map.getStyle()
  for (const layer of style.layers) if (layer.id.startsWith(PREFIX)) map.removeLayer(layer.id)
  for (const id of Object.keys(style.sources)) if (id.startsWith(PREFIX)) map.removeSource(id)
  for (const id of OUTLINE_BASE) map.setLayoutProperty(id, 'visibility', 'visible')
  map.setPaintProperty('states-visited', 'fill-opacity', 1)
}
