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
const items = (minutes = 75): ShapeItem[] => standard.map((template) => ({ template, slotMinutes: minutes }))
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

  it('die Zeit des Termins begrenzt nicht: der Wunsch geht auf, und die längere Dauer wird gemeldet', () => {
    const biceps = target('bizeps')
    const wanted = Math.round(base[biceps.id]) + 4
    // kein Platz: jeder Termin ist nur eine Minute lang
    const r = run({ [biceps.id]: wanted }, 1)
    expect(r.unmet).toEqual([])
    expect(r.after[biceps.id]).toBeGreaterThanOrEqual(wanted - 0.5)
    const longer = r.minutes.filter((m) => m.after > m.before)
    expect(longer.length).toBeGreaterThan(0)
    for (const m of r.minutes) {
      expect(m.slot).toBe(1)
      const t = applied(r.lists).find((x) => x.id === m.templateId)!
      expect(m.after).toBe(estimateMinutes(t, SEED_EXERCISE_BY_ID, SEED_SETTINGS.durationFactor))
    }
  })

  it('ein einzelnes Workout: der Regler zählt die Sätze dieses Workouts', () => {
    const template = standard[0]
    const own = templateVolume([template], SEED_EXERCISE_BY_ID, SEED_TARGETS).groups
    const t = SEED_TARGETS.find((x) => own[x.id] >= 2)!
    const wanted = Math.round(own[t.id]) + 2
    const r = shapePlan({ items: [{ template }], desired: { [t.id]: wanted }, targets: SEED_TARGETS, exercises: SEED_EXERCISE_BY_ID, settings: SEED_SETTINGS })
    expect([...r.lists.keys()]).toEqual([template.id])
    expect(Math.abs(r.after[t.id] - wanted)).toBeLessThanOrEqual(0.5)
    expect(r.minutes[0].after).toBeGreaterThan(r.minutes[0].before)
    expect(r.minutes[0].slot).toBeUndefined()
  })

  it('geht ein Wunsch nicht auf, steht er unter „unmet" mit dem erreichten Stand', () => {
    const biceps = target('bizeps')
    const r = run({ [biceps.id]: 400 })
    expect(r.unmet.map((u) => u.target.id)).toEqual([biceps.id])
    expect(r.unmet[0].got).toBe(r.after[biceps.id])
    expect(r.unmet[0].got).toBeLessThan(400)
  })

  it('Regler runter: Sätze fallen weg, jedes Workout behält mindestens zwei Übungen, andere Gruppen fallen hier nicht unter ihr Ziel oder ihren Stand', () => {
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

  it('halbe Sätze: ein halber Satz mehr oder weniger geht über eine Übung, bei der die Gruppe Nebenmuskel ist', () => {
    let hit = 0
    for (const t of SEED_TARGETS) {
      for (const delta of [0.5, -0.5]) {
        const wanted = base[t.id] + delta
        if (wanted < 0) continue
        const r = run({ [t.id]: wanted })
        // entweder genau getroffen oder ehrlich als nicht erreicht gemeldet
        if (r.unmet.length === 0) {
          expect(r.after[t.id], `${t.label} ${delta}`).toBe(wanted)
          expect(r.changes.length, t.label).toBeGreaterThan(0)
          hit++
        } else expect(r.unmet[0].got, t.label).toBe(r.after[t.id])
        expect(templateVolume(applied(r.lists), SEED_EXERCISE_BY_ID, SEED_TARGETS).groups).toEqual(r.after)
      }
    }
    expect(hit).toBeGreaterThan(3)
  })

  it('von 8,5 aus sind 9 und 10 erreichbar, nicht nur 9,5 und 10,5', () => {
    const t = SEED_TARGETS.find((x) => base[x.id] % 1 !== 0)
    if (!t) return
    for (const wanted of [Math.ceil(base[t.id]), Math.ceil(base[t.id]) + 1]) {
      const r = run({ [t.id]: wanted })
      if (r.unmet.length === 0) expect(r.after[t.id], `${t.label} ${wanted}`).toBe(wanted)
    }
  })
})
