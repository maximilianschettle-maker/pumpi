import { describe, expect, it } from 'vitest'
import { SEED_TARGETS } from '../seed/defaults.ts'
import { heatColor, referenceSets } from './heat.ts'

describe('Heatmap', () => {
  it('ohne Belastung keine Farbe, am Ziel strohgelb, darüber gleich', () => {
    expect(heatColor(0)).toBeUndefined()
    expect(heatColor(0.001)).toBe('rgb(47, 140, 240)')
    expect(heatColor(0.8)).toBe('rgb(240, 137, 78)')
    expect(heatColor(1)).toBe('rgb(246, 203, 133)')
    expect(heatColor(2.5)).toBe(heatColor(1))
  })

  it('Bezug ist das Ziel der Gruppe, sonst 6 Sätze', () => {
    expect(referenceSets('ruecken_lat', SEED_TARGETS)).toBe(12)
    expect(referenceSets('waden', SEED_TARGETS)).toBe(4)
    expect(referenceSets('unterarme', SEED_TARGETS)).toBe(6)
  })
})
