import { describe, expect, it } from 'vitest'
import { SEED_SETTINGS } from '../seed/defaults.ts'
import { EXAMPLE_TARGETS } from '../seed/example.ts'
import { SEED_EXERCISE_BY_ID } from '../seed/exercises.ts'
import { SEED_TEMPLATES, STANDARD_TEMPLATES } from '../seed/templates.seed.ts'
import type { Location, VolumeTarget } from '../types.ts'
import { estimateMinutes } from './duration.ts'
import { planSlots, unevenness, type PlanSlot } from './planner.ts'
import { MAX_SETS, tuneWeek, type TuneItem } from './tune.ts'
import { templateVolume } from './volume.ts'

const goal = (id: string, targetMin: number, targetMax: number, minimum: number) => ({ ...EXAMPLE_TARGETS.find((t) => t.id === id)!, targetMin, targetMax, minimum }) as VolumeTarget
// Ziele aus dem Handy-Test vom 18.12.2026: hohe Ziele für Arme und Schultern
const TARGETS = [goal('ruecken', 12, 16, 8), goal('brust', 12, 16, 8), goal('quads', 6, 11, 4), goal('hamstrings', 7, 11, 4), goal('glutes', 7, 11, 4), goal('schulter_seite', 12, 16, 8), goal('schulter_hinten', 6, 8, 4), goal('bizeps', 12, 16, 8), goal('trizeps', 12, 16, 8), goal('waden', 3, 6, 2), goal('core', 2, 4, 0)]
const tpl = (id: string) => SEED_TEMPLATES.find((t) => t.id === id)!
const item = (id: string, maxMinutes: number, extra: Partial<TuneItem> = {}): TuneItem => ({ id, location: tpl(id).location, maxMinutes, template: tpl(id), blocked: [], ...extra })
const base = { logged: {}, targets: TARGETS, exercises: SEED_EXERCISE_BY_ID, settings: SEED_SETTINGS }
const week = () => [item('std-1', 40), item('std-2', 20), item('std-3', 40), item('std-4', 20), item('std-5', 40)]

function volumeOf(items: TuneItem[], tuned: Map<string, { exercises: TuneItem['template']['exercises'] }>) {
  return templateVolume(items.map((i) => ({ ...i.template, exercises: tuned.get(i.id)?.exercises ?? i.template.exercises })), SEED_EXERCISE_BY_ID, TARGETS).groups
}

describe('Feinabstimmung der Woche', () => {
  it('Standardplan mit hohen Zielen: alle Gruppen erreichen ihr Ziel, keine liegt über der Obergrenze', () => {
    const items = week()
    const before = templateVolume(STANDARD_TEMPLATES, SEED_EXERCISE_BY_ID, TARGETS).groups
    expect(before.schulter_seite).toBeLessThan(12)
    const tuned = tuneWeek({ ...base, items })
    const groups = volumeOf(items, tuned)
    for (const t of TARGETS) {
      expect(groups[t.id], t.label).toBeGreaterThanOrEqual(t.targetMin)
      expect(groups[t.id], t.label).toBeLessThanOrEqual(t.targetMax)
    }
  })

  it('hält die Grenzen: höchstens 4 Sätze je Übung, kein Workout länger als sein Termin, nichts wird gestrichen', () => {
    const items = week()
    const tuned = tuneWeek({ ...base, items })
    expect(tuned.size).toBeGreaterThan(0)
    for (const i of items) {
      const after = tuned.get(i.id)
      if (!after) continue
      expect(estimateMinutes(after, SEED_EXERCISE_BY_ID, SEED_SETTINGS.durationFactor), i.id).toBeLessThanOrEqual(i.maxMinutes)
      expect(after.tuned!.length).toBeGreaterThan(0)
      i.template.exercises.forEach((te, n) => {
        expect(after.exercises[n].exerciseId).toBe(te.exerciseId)
        expect(after.exercises[n].sets).toBeGreaterThanOrEqual(te.sets)
        expect(after.exercises[n].sets).toBeLessThanOrEqual(MAX_SETS)
      })
    }
  })

  it('nennt, was sich geändert hat', () => {
    const tuned = tuneWeek({ ...base, items: week() })
    expect([...tuned.values()].flatMap((t) => t.tuned).join(' | ')).toMatch(/Seitheben \(Kurzhantel\) \d statt 2 Sätze/)
  })

  it('alles im Ziel: nichts ändert sich', () => {
    expect(tuneWeek({ ...base, targets: EXAMPLE_TARGETS, items: week() }).size).toBe(0)
  })

  it('keine Bein-Übung ins Oberkörper-Workout: fehlende Beine bleiben offen, wenn kein Bein-Workout da ist', () => {
    const items = [item('std-1', 60), item('fav-pull', 60)]
    const tuned = tuneWeek({ ...base, items })
    const legs = new Set(['quads', 'hamstrings', 'glutes', 'waden', 'adduktoren'])
    for (const t of tuned.values()) {
      for (const te of t.exercises) expect(SEED_EXERCISE_BY_ID.get(te.exerciseId)!.primaryMuscles.some((m) => legs.has(m)), te.exerciseId).toBe(false)
    }
    expect(volumeOf(items, tuned).quads).toBe(0)
  })

  it('fehlt eine Gruppe ganz, kommt eine Übung dazu; bei selbst gewählten Workouts nur Sätze', () => {
    const free = tuneWeek({ ...base, items: [item('std-1', 60), item('std-3', 60)] })
    expect([...free.values()].flatMap((t) => t.tuned).some((text) => text!.startsWith('dazu '))).toBe(true)
    const pinned = tuneWeek({ ...base, items: [item('std-1', 60, { setsOnly: true }), item('std-3', 60, { setsOnly: true })] })
    expect([...pinned.values()].flatMap((t) => t.tuned).some((text) => text!.startsWith('dazu '))).toBe(false)
  })

  it('nicht erholte Muskeln bekommen nichts dazu', () => {
    const tuned = tuneWeek({ ...base, items: week().map((i) => ({ ...i, blocked: ['schulter_seite' as const] })) })
    expect([...tuned.values()].flatMap((t) => t.tuned).join(' ')).not.toContain('Seitheben')
  })
})

describe('Wochenplaner mit Feinabstimmung', () => {
  const at = (day: number, hour: number) => new Date(2026, 11, day, hour)
  const slot = (day: number, hour: number, location: Location, maxMinutes: number, extra: Partial<PlanSlot> = {}): PlanSlot => ({ id: `${day}-${hour}`, start: at(day, hour), location, maxMinutes, open: true, ...extra })
  const SLOTS = [slot(14, 7, 'gym', 40), slot(15, 19, 'home', 20), slot(16, 7, 'gym', 40), slot(17, 19, 'home', 20), slot(18, 7, 'gym', 40)]
  const plan = (slots: PlanSlot[], autoTune?: boolean) => planSlots({ now: at(13, 12), slots, exercises: SEED_EXERCISE_BY_ID, templates: SEED_TEMPLATES, targets: TARGETS, settings: { ...SEED_SETTINGS, autoTune }, logs: [], sessions: [] })

  it('die Woche landet im Ziel, Dauer und Volumen der Termine stimmen mit den ergänzten Sätzen', () => {
    const p = plan(SLOTS)
    const groups = p.weeks[0].volume.groups
    for (const t of TARGETS) expect(groups[t.id], t.label).toBeGreaterThanOrEqual(t.targetMin)
    expect(p.assignments.every((a) => a.option!.minutes <= a.slot.maxMinutes)).toBe(true)
    expect(p.assignments.some((a) => (a.option!.template.tuned?.length ?? 0) > 0)).toBe(true)
    const sum = p.assignments.reduce((n, a) => n + a.option!.added.schulter_seite, 0)
    expect(sum).toBe(groups.schulter_seite)
    expect(p.weeks[0].warnings.join(' ')).not.toContain('unter Ziel')
  })

  it('abgeschaltet bleibt alles bei 2 Sätzen', () => {
    const p = plan(SLOTS, false)
    expect(p.assignments.every((a) => !a.option!.template.tuned)).toBe(true)
    expect(p.weeks[0].volume.groups.schulter_seite).toBeLessThan(12)
  })

  it('ein von Hand angepasstes Workout bleibt, wie es ist', () => {
    const custom = { ...tpl('std-1'), exercises: tpl('std-1').exercises.slice(0, 4) }
    const p = plan(SLOTS.map((s) => (s.id === '14-7' ? { ...s, custom } : s)))
    expect(p.assignments[0].option!.template.exercises).toEqual(custom.exercises)
    expect(p.assignments[0].option!.template.tuned).toBeUndefined()
  })
})

describe('gekürzte Workouts', () => {
  it('ein für die Zeit gekürztes Workout bekommt keine Sätze dazu', () => {
    const at = (day: number, hour: number) => new Date(2026, 11, day, hour)
    const slots: PlanSlot[] = [
      { id: 'a', start: at(14, 7), location: 'gym', maxMinutes: 24, open: true, pinnedTemplateId: 'ganzkoerper-gym' },
      { id: 'b', start: at(16, 7), location: 'gym', maxMinutes: 60, open: true },
    ]
    const p = planSlots({ now: at(13, 12), slots, exercises: SEED_EXERCISE_BY_ID, templates: SEED_TEMPLATES, targets: TARGETS, settings: SEED_SETTINGS, logs: [], sessions: [] })
    const trimmed = p.assignments.filter((a) => a.option!.trimmed.length > 0)
    expect(trimmed.length).toBeGreaterThan(0)
    for (const a of p.assignments) if (a.option!.trimmed.length > 0) expect(a.option!.template.tuned).toBeUndefined()
  })
})

describe('Workouts neu vorschlagen (Woche auf die Ziele optimiert)', () => {
  const at = (day: number, hour: number) => new Date(2026, 11, day, hour)
  const slot = (day: number, hour: number, location: Location, maxMinutes: number): PlanSlot => ({ id: `${day}-${hour}`, start: at(day, hour), location, maxMinutes, open: true })
  // Montag Ganzkörper und Mittwoch Pull sind gemacht, offen sind nur noch Do zu Hause und Fr im Gym
  const done: [string, Date][] = [['ganzkoerper-gym', at(14, 7)], ['fav-pull', at(16, 7)]]
  const logs = done.flatMap(([id, start], n) =>
    tpl(id).exercises.flatMap((te, i) =>
      Array.from({ length: te.sets }, (_, set) => ({ id: `${n}:${te.exerciseId}:${set}`, sessionId: `s${n}`, exerciseId: te.exerciseId, setNumber: set + 1, weightKg: 50, reps: te.repMin, loggedAt: new Date(start.getTime() + (i * 5 + set + 1) * 60_000).toISOString() })),
    ),
  )
  const sessions = done.map(([templateId, start]) => ({ startedAt: start.toISOString(), templateId }))
  const slots = [slot(14, 7, 'gym', 40), slot(16, 7, 'gym', 40), slot(17, 19, 'home', 20), slot(18, 7, 'gym', 40)].map((s) => ({ ...s, open: s.start >= at(17, 6) }))
  const plan = (goalWeeks: string[]) => planSlots({ now: at(17, 6), slots, exercises: SEED_EXERCISE_BY_ID, templates: SEED_TEMPLATES, targets: TARGETS, settings: { ...SEED_SETTINGS, goalWeeks }, logs, sessions })
  const missing = (p: ReturnType<typeof plan>) => TARGETS.reduce((sum, t) => sum + Math.max(0, t.targetMin - p.weeks[0].volume.groups[t.id]), 0)

  it('deckt mit den verbleibenden Terminen deutlich mehr vom Fehlenden und hält die Zeit ein', () => {
    const normal = plan([])
    const optimized = plan(['2026-12-14'])
    expect(missing(optimized)).toBeLessThan(missing(normal) - 4)
    expect(optimized.assignments.every((a) => a.option!.minutes <= a.slot.maxMinutes)).toBe(true)
    expect(optimized.assignments.some((a) => a.option!.template.source === 'generated')).toBe(true)
  })

  it('übernimmt den neuen Plan nur, wenn er die Ziele gleichmäßiger trifft', () => {
    const normal = plan([])
    const optimized = plan(['2026-12-14'])
    expect(optimized.weeks[0].optimized).toBe(true)
    expect(unevenness(optimized.weeks[0].volume, TARGETS)).toBeLessThan(unevenness(normal.weeks[0].volume, TARGETS))
    // frische Woche mit dem Standardplan: alle Ziele werden schon getroffen, der gewohnte Plan bleibt
    const fresh = [slot(14, 7, 'gym', 40), slot(15, 19, 'home', 20), slot(16, 7, 'gym', 40), slot(17, 19, 'home', 20), slot(18, 7, 'gym', 40)]
    const run = (goalWeeks: string[]) => planSlots({ now: at(13, 12), slots: fresh, exercises: SEED_EXERCISE_BY_ID, templates: SEED_TEMPLATES, targets: TARGETS, settings: { ...SEED_SETTINGS, goalWeeks }, logs: [], sessions: [] })
    const kept = run(['2026-12-14'])
    expect(kept.weeks[0].optimized).toBe(false)
    expect(kept.assignments.map((a) => a.option!.template.id)).toEqual(run([]).assignments.map((a) => a.option!.template.id))
    expect(run([]).weeks[0].optimized).toBeUndefined()
  })

  it('gilt nur für die gewählte Woche', () => {
    expect(plan(['2026-12-21']).assignments.map((a) => a.option!.template.id)).toEqual(plan([]).assignments.map((a) => a.option!.template.id))
  })
})
