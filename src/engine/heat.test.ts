import { describe, expect, it } from 'vitest'
import { SEED_TARGETS } from '../seed/defaults.ts'
import { heatColor, referenceSets } from './heat.ts'

describe('Heatmap', () => {
  it('ohne Belastung keine Farbe, am Ziel strohgelb, darüber gleich', () => {
    expect(heatColor(0)).toBeUndefined()
    expect(heatColor(0.001)).toBe('#7A4A1E')
    expect(heatColor(0.49)).toBe('#7A4A1E')
    expect(heatColor(0.5)).toBe('#D9822B')
    expect(heatColor(0.99)).toBe('#D9822B')
    expect(heatColor(1)).toBe('#FFE08A')
    expect(heatColor(2.5)).toBe(heatColor(1))
  })

  it('Bezug ist das Ziel der Gruppe, sonst 6 Sätze', () => {
    expect(referenceSets('ruecken_lat', SEED_TARGETS)).toBe(12)
    expect(referenceSets('waden', SEED_TARGETS)).toBe(4)
    expect(referenceSets('unterarme', SEED_TARGETS)).toBe(6)
  })
})
