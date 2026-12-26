import { describe, expect, it } from 'vitest'
import { SEED_SETTINGS, SEED_TARGETS } from '../seed/defaults.ts'
import { SEED_EXERCISE_BY_ID } from '../seed/exercises.ts'
import { SEED_TEMPLATES } from '../seed/templates.seed.ts'
import type { TemplateExercise, WorkoutTemplate } from '../types.ts'
import { estimateMinutes } from './duration.ts'
import { describeChange, shapePlan, targetFor, type ShapeItem } from './shape.ts'
import { MAX_SETS } from './tune.ts'
import { templateVolume } from './volume.ts'

const standard = SEED_TEMPLATES.filter((t) => t.isStandard)
const items = (minutes = 75): ShapeItem[] => standard.map((template) => ({ template, maxMinutes: minutes }))
const base = templateVolume(standard, SEED_EXERCISE_BY_ID, SEED_TARGETS).groups
const target = (label: string) => SEED_TARGETS.find((t) => t.label.toLowerCase().includes(label))!
const run = (desired: Record<string, number>, minutes = 75) =>
  shapePlan({ items: items(minutes), desired, targets: SEED_TARGETS, exercises: SEED_EXERCISE_BY_ID, settings: SEED_SETTINGS })
const applied = (lists: Map<string, TemplateExercise[]>): WorkoutTemplate[] => standard.map((t) => ({ ...t, exercises: lists.get(t.id) ?? t.exercises }))

describe('Standardplan nach Reglern formen', () => {
  it('ohne bewegten Regler ändert sich nichts', () => {
    const r = run({})
    expect(r.changes).toEqual([])
    expect(r.lists.size).toBe(0)
    expect(r.after).toEqual(base)
  })

  it('Regler hoch: die Gruppe erreicht den Wunsch, andere Gruppen bleiben fast gleich, nichts wird gestrichen', () => {
    const biceps = target('bizeps')
    const wanted = Math.round(base[biceps.id]) + 4
    const r = run({ [biceps.id]: wanted })
    expect(r.after[biceps.id]).toBeGreaterThanOrEqual(wanted - 0.5)
    expect(r.after[biceps.id]).toBeLessThanOrEqual(wanted + 0.5)
    expect(r.unmet).toEqual([])
    expect(r.changes.length).toBeGreaterThan(0)
    for (const t of SEED_TARGETS) {
      if (t.id === biceps.id) continue
      expect(r.after[t.id], t.label).toBeGreaterThanOrEqual(base[t.id])
      expect(r.after[t.id], t.label).toBeLessThanOrEqual(base[t.id] + 1)
    }
    // die gemeldeten Zahlen stimmen mit den neuen Übungslisten überein
    expect(templateVolume(applied(r.lists), SEED_EXERCISE_BY_ID, SEED_TARGETS).groups).toEqual(r.after)
    for (const list of r.lists.values()) for (const te of list) expect(te.sets).toBeLessThanOrEqual(MAX_SETS)
    for (const c of r.changes) for (const line of c.lines) expect(line.startsWith('Entfällt')).toBe(false)
  })

  it('kein Workout wird länger als sein Termin', () => {
    const biceps = target('bizeps')
    const longest = Math.max(...standard.map((t) => estimateMinutes(t, SEED_EXERCISE_BY_ID, SEED_SETTINGS.durationFactor)))
    const r = run({ [biceps.id]: Math.round(base[biceps.id]) + 10 }, longest)
    for (const t of applied(r.lists)) expect(estimateMinutes(t, SEED_EXERCISE_BY_ID, SEED_SETTINGS.durationFactor), t.name).toBeLessThanOrEqual(longest)
  })

  it('geht ein Wunsch nicht auf, steht er unter „unmet" mit dem erreichten Stand', () => {
    const biceps = target('bizeps')
    // kein Platz: jedes Workout darf nur so lang bleiben, wie es ist
    const r = run({ [biceps.id]: 40 }, 1)
    expect(r.unmet.map((u) => u.target.id)).toEqual([biceps.id])
    expect(r.unmet[0].got).toBe(r.after[biceps.id])
    expect(r.unmet[0].got).toBeLessThan(40)
  })

  it('Regler runter: Sätze fallen weg, jedes Workout behält mindestens zwei Übungen, andere Gruppen fallen nicht unter ihr Ziel oder ihren Stand', () => {
    const biceps = target('bizeps')
    const wanted = Math.max(0, Math.round(base[biceps.id]) - 3)
    const r = run({ [biceps.id]: wanted })
    expect(r.after[biceps.id]).toBeLessThan(base[biceps.id])
    expect(r.after[biceps.id]).toBeGreaterThanOrEqual(wanted)
    for (const t of applied(r.lists)) {
      expect(t.exercises.length, t.name).toBeGreaterThanOrEqual(2)
      for (const te of t.exercises) expect(te.sets).toBeGreaterThanOrEqual(1)
    }
    for (const t of SEED_TARGETS) {
      if (t.id === biceps.id) continue
      expect(r.after[t.id], t.label).toBeGreaterThanOrEqual(Math.min(base[t.id], t.targetMin))
    }
  })

  it('eine Gruppe hoch und eine runter in einem Schritt', () => {
    const biceps = target('bizeps')
    const triceps = target('trizeps')
    const r = run({ [biceps.id]: Math.round(base[biceps.id]) + 2, [triceps.id]: Math.round(base[triceps.id]) - 2 })
    expect(r.after[biceps.id]).toBeGreaterThan(base[biceps.id])
    expect(r.after[triceps.id]).toBeLessThan(base[triceps.id])
  })

  it('beschreibt Änderungen in Worten', () => {
    const [a, b, c] = standard[0].exercises
    const lines = describeChange([a, b], [{ ...a, sets: a.sets + 1 }, c], SEED_EXERCISE_BY_ID)
    expect(lines).toHaveLength(3)
    expect(lines[0]).toContain(`${a.sets + 1} statt`)
    expect(lines[1].startsWith('Neu: ')).toBe(true)
    expect(lines[2].startsWith('Entfällt: ')).toBe(true)
  })

  it('das Ziel folgt dem Regler und bleibt in sich stimmig', () => {
    const t = { ...SEED_TARGETS[0], minimum: 8, targetMin: 12, targetMax: 16 }
    expect(targetFor(t, 18)).toMatchObject({ goal: 'eigen', minimum: 8, targetMin: 18, targetMax: 22 })
    expect(targetFor(t, 5)).toMatchObject({ goal: 'eigen', minimum: 5, targetMin: 5, targetMax: 9 })
    expect(targetFor(t, 0)).toMatchObject({ minimum: 1, targetMin: 1, targetMax: 5 })
  })
})
