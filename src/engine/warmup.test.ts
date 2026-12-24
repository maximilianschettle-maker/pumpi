import { describe, expect, it } from 'vitest'
import { SEED_EXERCISE_BY_ID } from '../seed/exercises.ts'
import { STANDARD_TEMPLATES } from '../seed/templates.seed.ts'
import type { Exercise, TemplateExercise } from '../types.ts'
import { rampWeights, suggestWarmup, warmupSeconds } from './warmup.ts'

const ex = (id: string, patch: Partial<Exercise>): Exercise => ({
  id, name: id, primaryMuscles: [], secondaryMuscles: [], locations: ['gym', 'home'], equipment: 'bodyweight', type: 'compound',
  repMin: 8, repMax: 12, minutesPerSet: 2, isStaple: false, unit: 'reps', source: 'seed', ...patch,
})
const exercises = new Map(
  [
    ex('bank', { primaryMuscles: ['brust'], secondaryMuscles: ['trizeps', 'schulter_vorne'], equipment: 'barbell' }),
    ex('seitheben', { primaryMuscles: ['schulter_seite'], equipment: 'dumbbell', type: 'isolation' }),
    ex('kniebeuge', { primaryMuscles: ['quads', 'glutes'], secondaryMuscles: ['unterer_ruecken'], equipment: 'barbell' }),
    ex('beinbeuger', { primaryMuscles: ['hamstrings'], equipment: 'machine', type: 'isolation' }),
    ex('klimmzug', { primaryMuscles: ['ruecken_lat'], secondaryMuscles: ['bizeps'] }),
  ].map((e) => [e.id, e]),
)
const te = (exerciseId: string, sets = 3): TemplateExercise => ({ exerciseId, sets, repMin: 8, repMax: 12 })
const push = [te('bank'), te('seitheben')]
const legs = [te('kniebeuge'), te('beinbeuger')]
const LEG_MOVES = ['beinpendel', 'tiefe-hocke', 'kniebeugen-leicht', 'glute-bridge', 'seitliche-ausfallschritte', 'wadenheben-leicht']
const SHOULDER_MOVES = ['armkreisen', 'scapula-liegestuetze', 'wand-engel', 'leichte-liegestuetze', 'handgelenke']

describe('suggestWarmup', () => {
  it('beginnt mit dem Puls und endet mit leichten Sätzen der ersten Übung', () => {
    const w = suggestWarmup({ list: push, exercises, location: 'gym', minutes: 7 })
    expect(w[0].kind).toBe('puls')
    expect(w[w.length - 1]).toMatchObject({ kind: 'ramp', exerciseId: 'bank', rampSets: 2 })
    expect(w.length).toBeGreaterThan(3)
  })

  it('passt zu den Muskeln des Workouts', () => {
    const p = suggestWarmup({ list: push, exercises, location: 'gym', minutes: 10 }).map((i) => i.id)
    expect(p.some((id) => SHOULDER_MOVES.includes(id))).toBe(true)
    expect(p.some((id) => LEG_MOVES.includes(id))).toBe(false)
    const l = suggestWarmup({ list: legs, exercises, location: 'gym', minutes: 10 }).map((i) => i.id)
    expect(l.some((id) => LEG_MOVES.includes(id))).toBe(true)
    expect(l.some((id) => SHOULDER_MOVES.includes(id))).toBe(false)
  })

  it('hält die gewünschte Dauer ungefähr ein', () => {
    for (const list of [push, legs, [te('klimmzug')], [...push, ...legs]]) {
      for (const minutes of [5, 7, 10]) {
        for (const variant of [0, 1, 2]) {
          const seconds = warmupSeconds(suggestWarmup({ list, exercises, location: 'home', minutes, variant }))
          expect(seconds).toBeLessThanOrEqual(minutes * 60 + 15)
          expect(seconds).toBeGreaterThanOrEqual(minutes * 60 - 60)
        }
      }
    }
  })

  it('schlägt zu Hause nur vor, wofür das Equipment da ist', () => {
    const list = [te('klimmzug', 4)]
    for (const variant of [0, 1, 2, 3]) {
      const none = suggestWarmup({ list, exercises, location: 'home', homeGear: [], minutes: 10, variant }).map((i) => i.id)
      expect(none).not.toContain('band-pull-aparts')
      expect(none).not.toContain('scapula-haengen')
    }
    const withBar = suggestWarmup({ list, exercises, location: 'home', homeGear: ['stange'], minutes: 10 }).map((i) => i.id)
    expect(withBar).toContain('scapula-haengen')
    expect(suggestWarmup({ list, exercises, location: 'home', minutes: 10 })[0].id).toMatch(/^puls-(hampelmann|laufen|seil)$/)
  })

  it('ohne Gewicht gibt es einen lockeren Satz statt Aufwärmsätzen, bei 5 Minuten nur einen', () => {
    expect(suggestWarmup({ list: [te('klimmzug')], exercises, location: 'gym', minutes: 10 }).at(-1)).toMatchObject({ rampSets: 1 })
    expect(suggestWarmup({ list: push, exercises, location: 'gym', minutes: 5 }).at(-1)).toMatchObject({ rampSets: 1 })
  })

  it('„Anderer Vorschlag" ändert die Auswahl, derselbe Aufruf bleibt gleich', () => {
    const a = suggestWarmup({ list: [...push, ...legs], exercises, location: 'gym', minutes: 10 })
    const b = suggestWarmup({ list: [...push, ...legs], exercises, location: 'gym', minutes: 10, variant: 1 })
    expect(suggestWarmup({ list: [...push, ...legs], exercises, location: 'gym', minutes: 10 })).toEqual(a)
    expect(b.map((i) => i.id)).not.toEqual(a.map((i) => i.id))
  })

  it('liefert für jedes mitgelieferte Workout einen Vorschlag ohne doppelte Schritte', () => {
    for (const t of STANDARD_TEMPLATES) {
      const w = suggestWarmup({ list: t.exercises, exercises: SEED_EXERCISE_BY_ID, location: t.location, minutes: 7 })
      expect(w.length).toBeGreaterThanOrEqual(3)
      expect(new Set(w.map((i) => i.id)).size).toBe(w.length)
    }
    expect(suggestWarmup({ list: [], exercises, location: 'gym', minutes: 7 })).toEqual([])
  })
})

describe('rampWeights', () => {
  it('rechnet halbes und drei Viertel des Arbeitsgewichts, gerundet auf die Schritte', () => {
    expect(rampWeights(80, 2.5, 2)).toEqual([40, 60])
    expect(rampWeights(22, 1, 1)).toEqual([11])
    expect(rampWeights(0, 2.5, 2)).toEqual([])
  })
})
