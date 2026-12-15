import { describe, expect, it } from 'vitest'
import { MUSCLE_IDS } from '../types.ts'
import { BODY_FIGURES } from './bodyShapes.ts'

describe('Körper-Figuren', () => {
  it.each(['m', 'w'] as const)('Figur %s zeigt jeden Muskel und hat nur gültige Pfade', (form) => {
    const figure = BODY_FIGURES[form]
    const shown = new Set([...figure.front, ...figure.back].map((s) => s.muscle))
    for (const m of MUSCLE_IDS) expect(shown.has(m), m).toBe(true)
    for (const d of [figure.outline, figure.head, ...figure.front.map((s) => s.d), ...figure.back.map((s) => s.d)]) {
      expect(d).toMatch(/^M[\d.,\- a-zA-Z]+Z$/)
      expect(d).not.toMatch(/NaN|undefined|Infinity/)
    }
  })
})
