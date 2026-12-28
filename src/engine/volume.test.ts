import { describe, expect, it } from 'vitest'
import { EXAMPLE_AVAILABILITY, EXAMPLE_TARGETS } from '../seed/example.ts'
import { SEED_EXERCISES, SEED_EXERCISE_BY_ID } from '../seed/exercises.ts'
import { LIBRARY_TEMPLATES, SEED_TEMPLATES, STANDARD_TEMPLATES } from '../seed/templates.seed.ts'
import { estimateMinutes } from './duration.ts'
import type { VolumeTarget } from '../types.ts'
import { ampel, countVolume, deficit, groupWeight, reorderTargets, templateVolume } from './volume.ts'

const ex = (id: string) => {
  const e = SEED_EXERCISE_BY_ID.get(id)
  if (!e) throw new Error(id)
  return e
}
const target = (id: string) => EXAMPLE_TARGETS.find((t) => t.id === id)!

describe('Seed', () => {
  it('enthält 115 Übungen mit eindeutigen IDs', () => {
    expect(SEED_EXERCISES).toHaveLength(115)
    expect(new Set(SEED_EXERCISES.map((e) => e.id)).size).toBe(115)
  })

  it('Vorlagen verweisen nur auf Übungen, die am Ort der Vorlage möglich sind', () => {
    for (const t of SEED_TEMPLATES) {
      for (const te of t.exercises) {
        expect(ex(te.exerciseId).locations, `${t.name}: ${te.exerciseId}`).toContain(t.location)
      }
    }
  })

  it('Vorlagen haben eindeutige IDs', () => {
    expect(new Set(SEED_TEMPLATES.map((t) => t.id)).size).toBe(SEED_TEMPLATES.length)
  })
})

describe('Volumen-Zählung', () => {
  it('Hauptmuskel 1 Satz, Nebenmuskel 0,5 Satz', () => {
    const v = countVolume([{ exercise: ex('bankdruecken-langhantel'), sets: 2 }], EXAMPLE_TARGETS)
    expect(v.groups.brust).toBe(2)
    expect(v.groups.trizeps).toBe(1)
    expect(v.muscles.schulter_vorne).toBe(1)
    expect(v.groups.quads).toBe(0)
  })

  it('Rücken zählt pro Satz höchstens einmal, auch wenn Lat und oberer Rücken beide Hauptmuskel sind', () => {
    expect(groupWeight(ex('kabelrudern-eng'), ['ruecken_lat', 'ruecken_oben'])).toBe(1)
    const v = countVolume([{ exercise: ex('kabelrudern-eng'), sets: 2 }], EXAMPLE_TARGETS)
    expect(v.groups.ruecken).toBe(2)
    expect(v.muscles.ruecken_lat).toBe(2)
    expect(v.muscles.ruecken_oben).toBe(2)
  })

  it('direkte Sätze zählen nur, wo die Gruppe Hauptmuskel ist', () => {
    const v = countVolume(
      [
        { exercise: ex('latzug-breit'), sets: 2 },
        { exercise: ex('kurzhantel-curls'), sets: 2 },
      ],
      EXAMPLE_TARGETS,
    )
    expect(v.groups.bizeps).toBe(3)
    expect(v.direct.bizeps).toBe(2)
  })

  it('Ampel und Defizit', () => {
    const brust = target('brust')
    expect(ampel(10, brust)).toBe('gruen')
    expect(ampel(6, brust)).toBe('gelb')
    expect(ampel(5.5, brust)).toBe('rot')
    expect(deficit(4, brust)).toBe(6)
    expect(deficit(14, brust)).toBe(0)
  })
})

describe('Standardplan', () => {
  const week = templateVolume(STANDARD_TEMPLATES, SEED_EXERCISE_BY_ID, EXAMPLE_TARGETS)

  it('erreicht jedes Wochenziel', () => {
    for (const t of EXAMPLE_TARGETS) {
      expect(week.groups[t.id], t.label).toBeGreaterThanOrEqual(t.targetMin)
    }
  })

  it('hat die erwarteten Wochensätze', () => {
    expect(week.groups).toEqual({
      ruecken: 15,
      brust: 11,
      quads: 8,
      hamstrings: 7,
      glutes: 9,
      schulter_seite: 7,
      schulter_hinten: 4,
      bizeps: 10,
      trizeps: 12,
      waden: 4,
      core: 2,
    })
  })

  it('jedes Workout passt in seinen Standard-Termin', () => {
    for (const t of STANDARD_TEMPLATES) {
      const slot = EXAMPLE_AVAILABILITY.slots.find((s) => s.weekday === t.preferredSlot?.weekday)!
      expect(slot.location).toBe(t.location)
      expect(estimateMinutes(t, SEED_EXERCISE_BY_ID), t.name).toBeLessThanOrEqual(slot.maxMinutes)
    }
  })
})

describe('Bibliothek', () => {
  it('geschätzte Dauer je Vorlage', () => {
    const minutes = Object.fromEntries(LIBRARY_TEMPLATES.map((t) => [t.id, estimateMinutes(t, SEED_EXERCISE_BY_ID)]))
    expect(minutes).toEqual({
      'fav-push': 19,
      'fav-pull': 17,
      'fav-upper': 32,
      'fav-lower': 20,
      'ganzkoerper-gym': 38,
      'ganzkoerper-home': 24,
      'express-gym': 25,
      'express-home': 13,
      'oberkoerper-home': 20,
      'arme-schultern': 18,
      'beine-gym-kompakt': 24,
      'beine-home': 22,
    })
  })
})

describe('reorderTargets', () => {
  const all = ['a', 'b', 'c', 'd'].map((id, order) => ({ id, order }) as VolumeTarget)
  const ids = (shown: string[]) => reorderTargets(all, shown).sort((x, y) => x.order - y.order).map((x) => x.id)

  it('übernimmt die neue Reihenfolge', () => {
    expect(ids(['c', 'a', 'b', 'd'])).toEqual(['c', 'a', 'b', 'd'])
  })

  it('lässt ausgeblendete Gruppen an ihrem Platz', () => {
    expect(ids(['d', 'b'])).toEqual(['a', 'd', 'c', 'b'])
  })
})
