import { describe, expect, it } from 'vitest'
import { SEED_EXERCISES } from '../seed/exercises.ts'
import { SEED_TEMPLATES } from '../seed/templates.seed.ts'
import { MODULES } from '../sports/index.ts'
import type { WorkoutTemplate } from '../types.ts'
import { adaptedText, fitTemplates, limitSupersets } from './fit.ts'
import { applyGear } from './gear.ts'

const exercises = [...SEED_EXERCISES, ...MODULES.flatMap((m) => m.exercises)]
const byId = new Map(exercises.map((e) => [e.id, e]))
const templates = [...SEED_TEMPLATES, ...MODULES.flatMap((m) => m.templates)]
const profile = [{ sport: 'kraft' as const }, { sport: 'calisthenics' as const }]
const ALL = ['stange', 'griffe', 'parallettes', 'ringe', 'baender', 'kurzhanteln', 'abwheel', 'weste']

describe('Workouts ans Equipment anpassen', () => {
  it('lässt ohne Angabe und mit vollem Equipment alles unverändert', () => {
    expect(fitTemplates(templates, exercises, { profile })).toBe(templates)
    for (const t of fitTemplates(templates, exercises, { profile, homeGear: ALL })) expect(t.adapted, t.name).toBeUndefined()
  })

  it('ohne Equipment bleibt in keinem mitgelieferten Home-Workout eine Übung, die zu Hause nicht geht', () => {
    const fitted = fitTemplates(templates, exercises, { profile, homeGear: [] })
    const changed = fitted.filter((t) => t.adapted)
    expect(changed.length).toBeGreaterThan(0)
    for (const t of fitted.filter((x) => x.location === 'home')) {
      expect(t.exercises.length, t.name).toBeGreaterThan(0)
      expect(new Set(t.exercises.map((te) => te.exerciseId)).size, t.name).toBe(t.exercises.length)
      for (const te of t.exercises) expect(applyGear(byId.get(te.exerciseId)!, [])?.locations.includes('home'), `${t.name}: ${te.exerciseId}`).toBe(true)
    }
    expect(fitted.some((t) => t.note?.startsWith('Gewichtsweste'))).toBe(false)
    // Gym bleibt, wie es ist
    for (const t of fitted.filter((x) => x.location === 'gym')) expect(t.adapted).toBeUndefined()
  })

  it('Supersätze nach Wunsch: ja lässt alles, manchmal höchstens einen je Workout, nein keinen; eigene Workouts bleiben', () => {
    const groups = (t: WorkoutTemplate) => new Set(t.exercises.flatMap((te) => (te.supersetGroup ? [te.supersetGroup] : [])))
    const many = templates.find((t) => t.source === 'seed' && groups(t).size >= 2)!
    expect(many).toBeDefined()
    expect(fitTemplates(templates, exercises, { profile, supersets: 'ja' })).toBe(templates)
    const some = fitTemplates(templates, exercises, { profile, supersets: 'manchmal' })
    for (const t of some.filter((x) => x.source === 'seed')) expect(groups(t).size, t.name).toBeLessThanOrEqual(1)
    const kept = some.find((t) => t.id === many.id)!
    expect(groups(kept).size).toBe(1)
    // der eine Supersatz bleibt ganz: mindestens zwei Übungen
    expect(kept.exercises.filter((te) => te.supersetGroup).length).toBeGreaterThanOrEqual(2)
    expect(kept.exercises.map((te) => te.exerciseId)).toEqual(many.exercises.map((te) => te.exerciseId))
    for (const t of fitTemplates(templates, exercises, { profile, supersets: 'nein' }).filter((x) => x.source === 'seed')) expect(groups(t).size, t.name).toBe(0)
    const own: WorkoutTemplate = { ...many, id: 'mein', source: 'user' }
    expect(limitSupersets(own, 'nein')).toBe(own)
  })

  it('tauscht gegen eine Übung für denselben Hauptmuskel, lässt Skill-Stufen weg und fasst eigene Workouts nicht an', () => {
    const pull = fitTemplates(templates, exercises, { profile, homeGear: [] }).find((t) => t.id === 'cali-pull')!
    const original = templates.find((t) => t.id === 'cali-pull')!
    expect(pull.exercises.some((te) => te.exerciseId === 'klimmzuege-obergriff')).toBe(false)
    expect(pull.exercises.some((te) => te.exerciseId.startsWith('cali-front-lever'))).toBe(false)
    const swap = pull.adapted!.find((a) => a.from.startsWith('Klimmzüge'))!
    expect(swap.to).toBeDefined()
    expect(adaptedText(pull.adapted!)).toContain('entfällt')
    expect(pull.exercises.length).toBeLessThan(original.exercises.length)
    const own: WorkoutTemplate = { ...original, id: 'mein', source: 'user' }
    expect(fitTemplates([own], exercises, { profile, homeGear: [] })[0]).toBe(own)
  })
})
