import { describe, expect, it } from 'vitest'
import { FLEX_EXERCISE_BY_ID, FLEX_TEMPLATES } from '../sports/flex.ts'
import type { SetLog } from '../types.ts'
import { adjustFlex, defaultPhase, flexMinutes, sortByPhase } from './flex.ts'
import { lastLoads } from './recovery.ts'

const split = FLEX_TEMPLATES.find((t) => t.id === 'flex-laengsspagat-intensiv')!

describe('Flexibility-Workout vor dem Start anpassen', () => {
  it('kurz ist kürzer, lang ist länger, keine Übung fällt von selbst weg', () => {
    const kurz = adjustFlex(split.exercises, 'kurz')
    const lang = adjustFlex(split.exercises, 'lang')
    const normal = flexMinutes(split, FLEX_EXERCISE_BY_ID)
    expect(flexMinutes({ exercises: kurz }, FLEX_EXERCISE_BY_ID)).toBeLessThan(normal)
    expect(flexMinutes({ exercises: lang }, FLEX_EXERCISE_BY_ID)).toBeGreaterThan(normal)
    expect(kurz.map((te) => te.exerciseId)).toEqual(split.exercises.map((te) => te.exerciseId))
    for (const te of kurz) expect(te.sets).toBeGreaterThanOrEqual(1)
    for (const te of lang) expect(te.sets).toBeLessThanOrEqual(4)
    // Warm-up und Cooldown wachsen nicht mit
    for (const te of lang) if (te.phase === 'warmup' || te.phase === 'cooldown') expect(te.sets).toBe(split.exercises.find((x) => x.exerciseId === te.exerciseId)!.sets)
    expect(adjustFlex(split.exercises, 'normal')).toEqual(split.exercises)
  })

  it('weggelassene Übungen fehlen, die Vorlage bleibt unberührt', () => {
    const before = JSON.stringify(split.exercises)
    const list = adjustFlex(split.exercises, 'normal', new Set(['flex-couch-stretch']))
    expect(list).toHaveLength(split.exercises.length - 1)
    expect(list.some((te) => te.exerciseId === 'flex-couch-stretch')).toBe(false)
    expect(JSON.stringify(split.exercises)).toBe(before)
  })
})

describe('Erholung nach Flexibility-Übungen', () => {
  const at = '2026-12-20T10:00:00.000Z'
  const log = (exerciseId: string, feel?: 1 | 2 | 3): SetLog => ({ id: exerciseId, sessionId: 's', exerciseId, setNumber: 1, weightKg: 0, reps: 10, loggedAt: at, feel })
  const upTo = new Date('2026-12-21T10:00:00.000Z')

  it('eine fordernde Übung (Belastung ab 3) belastet ihre Hauptmuskeln, eine leichte nicht', () => {
    // Exzentrische Spagat-Slides: Belastung 4, Hauptmuskeln Hamstrings und Hüftbeuger
    expect([...lastLoads([log('flex-spagat-slides')], FLEX_EXERCISE_BY_ID, upTo).keys()].sort()).toEqual(['hamstrings', 'hueftbeuger'])
    // Glute Bridge im Warm-up: Belastung 2
    expect(lastLoads([log('flex-glute-bridge')], FLEX_EXERCISE_BY_ID, upTo).size).toBe(0)
    // passives Dehnen hat keine arbeitenden Muskeln
    expect(lastLoads([log('flex-halber-spagat')], FLEX_EXERCISE_BY_ID, upTo).size).toBe(0)
  })

  it('ein als leicht empfundener Satz braucht keine Erholung', () => {
    expect(lastLoads([log('flex-spagat-slides', 1)], FLEX_EXERCISE_BY_ID, upTo).size).toBe(0)
    expect(lastLoads([log('flex-spagat-slides', 3)], FLEX_EXERCISE_BY_ID, upTo).size).toBe(2)
  })
})

describe('Editor für eigene Workouts', () => {
  it('sortiert nach Phasen und behält die Reihenfolge innerhalb einer Phase', () => {
    const list = [
      { exerciseId: 'c', phase: 'passiv' as const },
      { exerciseId: 'a', phase: 'kraft' as const },
      { exerciseId: 'w', phase: 'warmup' as const },
      { exerciseId: 'b', phase: 'kraft' as const },
      { exerciseId: 'x' },
    ]
    expect(sortByPhase(list).map((te) => te.exerciseId)).toEqual(['w', 'a', 'b', 'c', 'x'])
  })

  it('schlägt für jede Übung eine sinnvolle Phase vor', () => {
    const phase = (id: string) => defaultPhase(FLEX_EXERCISE_BY_ID.get(id)!)
    expect(phase('flex-halber-spagat')).toBe('passiv')
    expect(phase('flex-pnf-hamstrings')).toBe('passiv')
    expect(phase('flex-spagat-slides')).toBe('kraft')
    expect(phase('flex-marschieren')).toBe('warmup')
    expect(phase('flex-beinheben-rueckenlage')).toBe('aktiv')
  })
})
