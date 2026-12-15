import { describe, expect, it } from 'vitest'
import { EXAMPLE_TARGETS } from '../seed/example.ts'
import { SEED_EXERCISES, SEED_EXERCISE_BY_ID } from '../seed/exercises.ts'
import { STANDARD_TEMPLATES } from '../seed/templates.seed.ts'
import type { TemplateExercise } from '../types.ts'
import { estimateMinutes } from './duration.ts'
import { FOCUS, checkTemplate, draftWorkout, moveExercise, sortExercises, suggestMuscles, toggleSuperset } from './editor.ts'

const te = (exerciseId: string, extra: Partial<TemplateExercise> = {}): TemplateExercise => {
  const ex = SEED_EXERCISE_BY_ID.get(exerciseId)!
  return { exerciseId, sets: 2, repMin: ex.repMin, repMax: ex.repMax, ...extra }
}
const ids = (list: TemplateExercise[]) => list.map((x) => x.exerciseId)
const run = (list: TemplateExercise[], maxMinutes?: number) => checkTemplate(list, 'gym', SEED_EXERCISE_BY_ID, { maxMinutes })

describe('Entwurf', () => {
  it('deckt die gewählten Muskeln, passt in die Zeit, Grundübungen zuerst', () => {
    for (const [location, minutes] of [['gym', 30], ['home', 20]] as const) {
      const list = draftWorkout(SEED_EXERCISES, { location, minutes, muscles: FOCUS.push.muscles })
      expect(list.length).toBeGreaterThanOrEqual(3)
      expect(estimateMinutes({ exercises: list }, SEED_EXERCISE_BY_ID)).toBeLessThanOrEqual(minutes)
      const exs = list.map((x) => SEED_EXERCISE_BY_ID.get(x.exerciseId)!)
      expect(exs.every((e) => e.locations.includes(location))).toBe(true)
      for (const m of FOCUS.push.muscles) expect(exs.some((e) => e.primaryMuscles.includes(m))).toBe(true)
      expect(exs[0].type).toBe('compound')
    }
  })

  it('Vorschlag nimmt Muskeln mit Defizit, die erholt sind', () => {
    const groups = Object.fromEntries(EXAMPLE_TARGETS.map((t) => [t.id, t.id === 'brust' ? 99 : 0]))
    const muscles = suggestMuscles(EXAMPLE_TARGETS, groups, new Set(['quads']))
    expect(muscles).not.toContain('brust')
    expect(muscles).not.toContain('quads')
    expect(muscles.length).toBeGreaterThan(0)
  })
})

describe('Prüfregeln', () => {
  it('der Standardplan besteht ohne Dauer-, Grundübungs- und Reihenfolge-Meldung', () => {
    const checks = checkTemplate(STANDARD_TEMPLATES[2].exercises, 'gym', SEED_EXERCISE_BY_ID, { maxMinutes: 40 })
    expect(checks.map((c) => c.id).filter((id) => ['dauer', 'grunduebung', 'reihenfolge', 'leer'].includes(id))).toEqual([])
  })

  it('zu lang: streicht eine Isolationsübung, keine Stammübung', () => {
    const list = [te('bankdruecken-langhantel'), te('kabelrudern-eng'), te('kurzhantel-curls'), te('seitheben-am-kabel')]
    const check = run(list, 10).find((c) => c.id === 'dauer')!
    expect(check.fix!.label).toBe('Seitheben am Kabel streichen')
    expect(ids(check.fix!.apply())).toEqual(ids(list).slice(0, 3))
  })

  it('Gegenspieler fehlt: bietet eine passende Übung an', () => {
    const check = run([te('bankdruecken-langhantel')]).find((c) => c.id === 'gegenspieler:Rücken')!
    const added = check.fix!.apply()
    const ex = SEED_EXERCISE_BY_ID.get(added[1].exerciseId)!
    expect(['ruecken_lat', 'ruecken_oben']).toContain(ex.primaryMuscles[0])
    expect(run(added).some((c) => c.id === 'gegenspieler:Rücken')).toBe(false)
  })

  it('keine Grundübung: bietet eine an', () => {
    const check = run([te('kurzhantel-curls'), te('seitheben-kurzhantel')]).find((c) => c.id === 'grunduebung')!
    expect(SEED_EXERCISE_BY_ID.get(check.fix!.apply()[2].exerciseId)!.type).toBe('compound')
  })

  it('zwei sehr ähnliche Übungen: eine tauschen', () => {
    const check = run([te('beinbeuger-liegend'), te('beinbeuger-sitzend')]).find((c) => c.id.startsWith('aehnlich'))!
    expect(check.text).toContain('sehr ähnlich')
    if (check.fix) expect(ids(check.fix.apply())[1]).not.toBe('beinbeuger-sitzend')
  })

  it('Reihenfolge: sortiert Grundübungen nach vorn', () => {
    const list = [te('kurzhantel-curls'), te('kniebeuge-langhantel'), te('bankdruecken-langhantel')]
    const check = run(list).find((c) => c.id === 'reihenfolge')!
    expect(ids(check.fix!.apply())).toEqual(['kniebeuge-langhantel', 'bankdruecken-langhantel', 'kurzhantel-curls'])
  })

  it('Supersatz-Vorschlag für Gegenspieler stellt die beiden nebeneinander', () => {
    const list = [te('bankdruecken-langhantel'), te('seitheben-kurzhantel'), te('kabelrudern-eng')]
    const fixed = run(list).find((c) => c.id === 'supersatz:Brust')!.fix!.apply()
    expect(ids(fixed)).toEqual(['bankdruecken-langhantel', 'kabelrudern-eng', 'seitheben-kurzhantel'])
    expect(fixed[0].supersetGroup).toBe('A')
    expect(fixed[1].supersetGroup).toBe('A')
    expect(run(fixed).some((c) => c.id === 'supersatz:Brust')).toBe(false)
  })
})

describe('Bearbeiten', () => {
  const list: TemplateExercise[] = ['a', 'b', 'c'].map((exerciseId) => ({ exerciseId, sets: 2, repMin: 8, repMax: 12 }))
  it('Supersatz verbinden und lösen', () => {
    const linked = toggleSuperset(list, 'a')
    expect(linked.map((x) => x.supersetGroup)).toEqual(['A', 'A', undefined])
    expect(toggleSuperset(linked, 'b').map((x) => x.supersetGroup)).toEqual([undefined, undefined, undefined])
    expect(toggleSuperset(list, 'c')).toBe(list)
  })
  it('Verschieben löst zerrissene Supersätze auf', () => {
    const linked = toggleSuperset(list, 'a')
    const moved = moveExercise(linked, 'b', 1)
    expect(ids(moved)).toEqual(['a', 'c', 'b'])
    expect(moved.every((x) => !x.supersetGroup)).toBe(true)
    expect(moveExercise(list, 'a', -1)).toBe(list)
  })
  it('Sortieren hält Supersätze zusammen', () => {
    const l = [te('kurzhantel-curls', { supersetGroup: 'A' }), te('seitheben-kurzhantel', { supersetGroup: 'A' }), te('kniebeuge-langhantel')]
    expect(ids(sortExercises(l, SEED_EXERCISE_BY_ID))[0]).toBe('kniebeuge-langhantel')
  })
})
