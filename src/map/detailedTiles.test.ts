import { describe, expect, it } from 'vitest'
import { ENGLISH_NAME, inEnglish } from './detailedTiles.ts'

// OpenFreeMap's own place label: the Latin name, then the local script under it when there is one.
const BOTH = ['case', ['has', 'name:nonlatin'], ['concat', ['get', 'name:latin'], '\n', ['get', 'name:nonlatin']], ['coalesce', ['get', 'name_en'], ['get', 'name']]]

describe('detailed map labels', () => {
  it('show a place by its English name, else its Latin one, never the local script', () => {
    const layer = inEnglish({ id: 'ofm-label_city', type: 'symbol', layout: { 'text-field': BOTH, 'text-size': 12 } })
    expect(layer.layout['text-field']).toEqual(ENGLISH_NAME)
    expect(layer.layout['text-size']).toBe(12)
    expect(JSON.stringify(ENGLISH_NAME)).not.toContain('nonlatin')
  })

  it('leave labels that aren’t names (road numbers) and other layers as they are', () => {
    const shield = { id: 'ofm-road_shield', type: 'symbol', layout: { 'text-field': ['to-string', ['get', 'ref']] } }
    expect(inEnglish(shield)).toBe(shield)
    const water = { id: 'ofm-water', type: 'fill' }
    expect(inEnglish(water)).toBe(water)
  })
})
