import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { addFlexMeasure, deleteFlexMeasure, setFlexLevel, toggleFlexCheck, toggleFlexGoal } from '../db/flexGoals.ts'
import { PumpiDB } from '../db/schema.ts'
import { ensureSeeded } from '../db/seed.ts'
import { FLEX_TEMPLATES } from '../sports/flex.ts'
import { FLEX_GOALS, FLEX_GOAL_BY_ID } from '../sports/goals.ts'
import type { FlexMeasure } from '../types.ts'
import { goalState, latestMeasure, startLength, visibleGoals, weakerSide } from './flexGoals.ts'

let n = 0
const m = (goalId: string, value: number, extra: Partial<FlexMeasure> = {}): FlexMeasure => ({ id: `m${n++}`, goalId, at: `2026-12-${String(10 + n).padStart(2, '0')}T10:00:00.000Z`, value, ...extra })

describe('Ziele mit Messwerten', () => {
  it('die Inhalte sind in sich stimmig', () => {
    expect(new Set(FLEX_GOALS.map((g) => g.id)).size).toBe(FLEX_GOALS.length)
    const templates = new Set(FLEX_TEMPLATES.map((t) => t.id))
    for (const g of FLEX_GOALS) {
      expect(g.steps.length, g.id).toBeGreaterThanOrEqual(3)
      // Meilensteine werden strikt schwerer
      for (let i = 1; i < g.steps.length; i++) {
        if (g.measure.better === 'weniger') expect(g.steps[i].value, g.id).toBeLessThan(g.steps[i - 1].value)
        else expect(g.steps[i].value, g.id).toBeGreaterThan(g.steps[i - 1].value)
      }
      expect(g.needs.length, g.id).toBeGreaterThanOrEqual(2)
      expect(new Set(g.needs.map((x) => x.id)).size, g.id).toBe(g.needs.length)
      for (const w of g.workouts) expect(templates.has(w), `${g.id}: ${w}`).toBe(true)
      expect(g.sports.length, g.id).toBeGreaterThan(0)
    }
    // alle Ziele aus dem Papier, die es nicht schon als Leiter gibt
    expect(FLEX_GOALS.filter((g) => g.group === 'flexibilitaet')).toHaveLength(8)
    expect(FLEX_GOALS.filter((g) => g.group === 'ballett')).toHaveLength(7)
    expect(FLEX_GOALS.filter((g) => g.group === 'akrobatik')).toHaveLength(6)
    expect(FLEX_GOALS.filter((g) => g.group === 'calisthenics').map((g) => g.id)).toEqual(['v-sit', 'press-to-handstand'])
  })

  it('sichtbar sind nur die Ziele der gewählten Sportarten', () => {
    expect(visibleGoals(FLEX_GOALS, [{ sport: 'kraft' }])).toEqual([])
    expect(visibleGoals(FLEX_GOALS, [{ sport: 'kraft' }, { sport: 'calisthenics' }]).map((g) => g.id)).toEqual(['v-sit', 'press-to-handstand'])
    expect(visibleGoals(FLEX_GOALS, [{ sport: 'tanzen' }]).every((g) => g.group === 'ballett')).toBe(true)
    expect(visibleGoals(FLEX_GOALS, [{ sport: 'stretching' }])).toHaveLength(8 + 7 + 6)
  })

  it('Abstand: kleiner ist besser, die Stufe folgt dem letzten Messwert', () => {
    const g = FLEX_GOAL_BY_ID.get('seitspagat')!
    expect(goalState(g, []).level).toBe(0)
    expect(goalState(g, [m(g.id, 50)]).level).toBe(0)
    expect(goalState(g, [m(g.id, 50), m(g.id, 24)]).level).toBe(2)
    // der letzte Wert zählt, nicht der beste
    expect(goalState(g, [m(g.id, 0), m(g.id, 30)]).level).toBe(1)
    expect(goalState(g, [m(g.id, 0)]).level).toBe(g.steps.length)
  })

  it('beidseitig: erst mit beiden Seiten gibt es eine Stufe, und die schwächere Seite bestimmt sie', () => {
    const g = FLEX_GOAL_BY_ID.get('arabesque')!
    const one = goalState(g, [m(g.id, 95, { side: 'links' })])
    expect(one.level).toBe(0)
    expect(one.missingSide).toBe('rechts')
    const both = goalState(g, [m(g.id, 95, { side: 'links' }), m(g.id, 72, { side: 'rechts' })])
    expect(both.level).toBe(2)
    expect(weakerSide(g, both)).toBe('rechts')
  })

  it('aktiv und passiv: die Stufe folgt dem passiven Wert, der aktive wird getrennt geführt', () => {
    const g = FLEX_GOAL_BY_ID.get('pancake')!
    const list = [m(g.id, 8, { mode: 'passiv' }), m(g.id, 30, { mode: 'aktiv' })]
    expect(goalState(g, list).level).toBe(3)
    expect(latestMeasure(list, g.id, undefined, 'aktiv')!.value).toBe(30)
  })

  it('nach einer Pause startet die Vorschau kurz', () => {
    expect(startLength('pause')).toBe('kurz')
    expect(startLength('normal')).toBe('normal')
    expect(startLength(undefined)).toBe('normal')
  })

  it('Ziele, Messwerte, Haken und Einstufung werden gespeichert', async () => {
    const db = new PumpiDB('flex-goals-test')
    await ensureSeeded(db)
    await toggleFlexGoal(db, 'pancake')
    await toggleFlexGoal(db, 'pike')
    await toggleFlexGoal(db, 'pike')
    await addFlexMeasure(db, { goalId: 'pancake', value: 20, mode: 'passiv', note: ' ' })
    await addFlexMeasure(db, { goalId: 'pancake', value: 18, mode: 'passiv', note: 'Zieht links in der Leiste' })
    await toggleFlexCheck(db, 'pancake', 'becken')
    await setFlexLevel(db, { experience: 'mittel' })
    await setFlexLevel(db, { condition: 'pause' })
    let s = (await db.settings.get('main'))!
    expect(s.flexGoals).toEqual(['pancake'])
    expect(s.flexMeasures!.map((x) => x.value)).toEqual([20, 18])
    expect(s.flexMeasures![0].note).toBeUndefined()
    expect(s.flexChecks).toEqual({ pancake: ['becken'] })
    expect(s.flexLevel).toEqual({ experience: 'mittel', condition: 'pause' })
    await deleteFlexMeasure(db, s.flexMeasures![1].id)
    await toggleFlexCheck(db, 'pancake', 'becken')
    s = (await db.settings.get('main'))!
    expect(s.flexMeasures).toHaveLength(1)
    expect(s.flexChecks).toEqual({ pancake: [] })
  })
})
