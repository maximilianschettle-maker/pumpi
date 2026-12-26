import { describe, expect, it } from 'vitest'
import { SEED_SETTINGS } from '../seed/defaults.ts'
import { EXAMPLE_TARGETS } from '../seed/example.ts'
import { SEED_EXERCISE_BY_ID } from '../seed/exercises.ts'
import { SEED_TEMPLATES } from '../seed/templates.seed.ts'
import type { Location, Session, SetLog } from '../types.ts'
import { planSlots, slotStatus, type PlanSlot } from './planner.ts'

// Montag, 14. Dezember 2026, Ortszeit
const at = (day: number, hour: number) => new Date(2026, 11, day, hour)
const slot = (day: number, hour: number, location: Location, maxMinutes: number, extra: Partial<PlanSlot> = {}): PlanSlot => ({
  id: `${day}-${hour}`,
  start: at(day, hour),
  location,
  maxMinutes,
  open: true,
  ...extra,
})
const tpl = (id: string) => SEED_TEMPLATES.find((t) => t.id === id)!

function history(entries: [string, Date][]) {
  const logs: SetLog[] = []
  const sessions: Pick<Session, 'startedAt' | 'templateId'>[] = []
  entries.forEach(([id, start], n) => {
    sessions.push({ startedAt: start.toISOString(), templateId: id })
    let minute = 2
    for (const te of tpl(id).exercises) {
      for (let set = 1; set <= te.sets; set++) {
        logs.push({ id: `${n}:${te.exerciseId}:${set}`, sessionId: `s${n}`, exerciseId: te.exerciseId, setNumber: set, weightKg: 50, reps: te.repMin, loggedAt: new Date(start.getTime() + minute++ * 60_000).toISOString() })
      }
    }
  })
  return { logs, sessions }
}

const STANDARD = [slot(14, 7, 'gym', 40), slot(15, 19, 'home', 20), slot(16, 7, 'gym', 40), slot(17, 19, 'home', 20), slot(18, 7, 'gym', 40)]
const lastWeek: [string, Date][] = [['std-1', at(7, 7)], ['std-2', at(8, 19)], ['std-3', at(9, 7)], ['std-4', at(10, 19)], ['std-5', at(11, 7)]]

function plan(slots: PlanSlot[], entries: [string, Date][] = [], now = at(13, 12)) {
  return planSlots({ now, slots, exercises: SEED_EXERCISE_BY_ID, templates: SEED_TEMPLATES, targets: EXAMPLE_TARGETS, settings: SEED_SETTINGS, ...history(entries) })
}
const ids = (p: ReturnType<typeof plan>) => p.assignments.map((a) => a.option?.template.id)

describe('Wochenplaner', () => {
  it('Standardwoche ergibt den Standardplan, mit und ohne Vorwoche', () => {
    expect(ids(plan(STANDARD))).toEqual(['std-1', 'std-2', 'std-3', 'std-4', 'std-5'])
    const p = plan(STANDARD, lastWeek)
    expect(ids(p)).toEqual(['std-1', 'std-2', 'std-3', 'std-4', 'std-5'])
    expect(p.weeks).toHaveLength(1)
    expect(p.weeks[0].weekStart).toBe('2026-12-14')
    expect(p.weeks[0].volume.groups.ruecken).toBe(15)
    expect(p.assignments.every((a) => a.option!.minutes <= a.slot.maxMinutes)).toBe(true)
  })

  it('eine unberührte Standardwoche bekommt den Standardplan, auch nach einer durcheinandergeratenen Woche', () => {
    const messy: [string, Date][] = [['fav-upper', at(9, 7)], ['std-2', at(10, 19)], ['fav-upper', at(11, 7)], ['ganzkoerper-gym', at(12, 9)]]
    const p = plan(STANDARD, messy)
    expect(ids(p)).toEqual(['std-1', 'std-2', 'std-3', 'std-4', 'std-5'])
    expect(p.assignments.every((a) => !a.pinned)).toBe(true)
    // selbst Gewähltes geht vor
    const pinned = plan(STANDARD.map((s) => (s.id === '14-7' ? { ...s, pinnedTemplateId: 'fav-upper' } : s)), messy)
    expect(ids(pinned)[0]).toBe('fav-upper')
  })

  it('ein Gym-Termin weniger (Mo/Di/Do/Fr): beide Gym-Termine bekommen Beine, Home übernimmt Oberkörper', () => {
    const p = plan([slot(14, 7, 'gym', 40), slot(15, 19, 'home', 20), slot(17, 19, 'home', 20), slot(18, 7, 'gym', 40)], lastWeek)
    const [mo, di, don, fr] = p.assignments.map((a) => a.option!)
    for (const gym of [mo, fr]) {
      expect(gym.added.quads).toBeGreaterThan(0)
      expect(gym.added.hamstrings).toBeGreaterThan(0)
    }
    for (const home of [di, don]) {
      expect(home.added.quads).toBe(0)
      expect(home.added.ruecken + home.added.brust).toBeGreaterThan(0)
    }
    // die Beine landen trotz fehlendem Mittwoch im gelben oder grünen Bereich
    expect(p.weeks[0].volume.groups.quads).toBeGreaterThanOrEqual(6)
    expect(p.weeks[0].volume.groups.hamstrings).toBeGreaterThanOrEqual(4)
  })

  it('nur 3 Home-Termine: Oberkörper verteilt, genau ein Workout mit Beinen, Warnung', () => {
    const p = plan([slot(14, 19, 'home', 30), slot(16, 19, 'home', 30), slot(18, 19, 'home', 30)], lastWeek)
    const picked = ids(p)
    // seit der Beinbeuger am Freitag der Vorwoche liegt (18.12.2026), übernimmt „Ganzkörper Home" die Beine
    const legs = ['beine-home', 'ganzkoerper-home']
    expect(picked.filter((id) => legs.includes(id ?? ''))).toHaveLength(1)
    const others = p.assignments.filter((a) => !legs.includes(a.option!.template.id))
    expect(others.every((a) => a.option!.added.ruecken + a.option!.added.brust > 0)).toBe(true)
    expect(p.weeks[0].warnings.join(' ')).toMatch(/Beine kommen diese Woche zu kurz/)
  })

  it('schiebt keine Gruppe über die Obergrenze, solange andere unter Ziel sind (Rücken 20 bei hohen Arm- und Schulterzielen)', () => {
    // Ziele aus dem Handy-Test vom 18.12.2026, Workouts ohne festen Wochentag
    const goal = (id: string, targetMin: number, targetMax: number, minimum: number) => ({ ...EXAMPLE_TARGETS.find((t) => t.id === id)!, targetMin, targetMax, minimum })
    const targets = [goal('ruecken', 12, 16, 8), goal('brust', 12, 16, 8), goal('quads', 6, 11, 4), goal('hamstrings', 7, 11, 4), goal('glutes', 7, 11, 4), goal('schulter_seite', 12, 16, 8), goal('schulter_hinten', 6, 8, 4), goal('bizeps', 12, 16, 8), goal('trizeps', 12, 16, 8), goal('waden', 3, 6, 2), goal('core', 2, 4, 0)]
    const templates = SEED_TEMPLATES.map((t) => ({ ...t, isStandard: false, standardPos: undefined, preferredSlot: undefined }))
    const p = planSlots({ now: at(13, 12), slots: STANDARD, exercises: SEED_EXERCISE_BY_ID, templates, targets, settings: SEED_SETTINGS, logs: [], sessions: [] })
    const groups = p.weeks[0].volume.groups
    for (const t of targets) expect(groups[t.id], t.label).toBeLessThanOrEqual(t.targetMax)
    expect(groups.brust).toBeGreaterThanOrEqual(12)
    expect(groups.trizeps).toBeGreaterThanOrEqual(12)
  })

  it('Neuplanung: fällt der Mittwoch aus, übernimmt der Freitag die Beine', () => {
    const slots = STANDARD.map((s) => (s.id === '16-7' ? { ...s, open: false } : s)).map((s) => (s.start < at(16, 0) ? { ...s, open: false } : s))
    const p = plan(slots, [...lastWeek, ['std-1', at(14, 7)], ['std-2', at(15, 19)]], at(16, 12))
    expect(p.assignments.map((a) => a.slot.id)).toEqual(['17-19', '18-7'])
    const fr = p.assignments[1].option!
    expect(fr.added.quads).toBeGreaterThan(0)
    expect(fr.added.hamstrings).toBeGreaterThan(0)
    expect(p.weeks[0].warnings.join(' ')).toMatch(/unter Ziel/)
  })

  it('für einen Termin angepasstes Workout steht fest und zählt mit seinen Sätzen in die Woche', () => {
    const before = plan(STANDARD)
    const base = tpl('std-1')
    // erste Übung gestrichen, die zweite bekommt drei Sätze mehr
    const exercises = base.exercises.slice(1).map((te, i) => (i === 0 ? { ...te, sets: te.sets + 3 } : te))
    const custom = { ...base, exercises }
    const p = plan(STANDARD.map((s) => (s.id === '14-7' ? { ...s, custom } : s)))
    expect(ids(p)).toEqual(['std-1', 'std-2', 'std-3', 'std-4', 'std-5'])
    expect(p.assignments[0].adjusted).toBe(true)
    expect(p.assignments[0].option!.template.exercises).toEqual(exercises)
    expect(p.assignments.slice(1).every((a) => !a.adjusted)).toBe(true)
    expect(p.weeks[0].volume.groups).not.toEqual(before.weeks[0].volume.groups)
    const total = (v: Record<string, number>) => Object.values(v).reduce((a, b) => a + b, 0)
    expect(total(p.assignments[0].option!.added)).not.toBe(total(before.assignments[0].option!.added))
  })

  it('selbst gewählte Vorlage bleibt stehen, Regelverstöße werden gemeldet', () => {
    const p = plan([slot(14, 7, 'gym', 40, { pinnedTemplateId: 'std-3' }), slot(15, 7, 'gym', 40, { pinnedTemplateId: 'std-5' }), slot(16, 19, 'home', 4, { pinnedTemplateId: 'std-2' })])
    expect(ids(p)).toEqual(['std-3', 'std-5', 'std-2'])
    expect(p.assignments.every((a) => a.pinned)).toBe(true)
    const text = p.weeks[0].warnings.join(' ')
    expect(text).toContain('noch nicht erholt')
    expect(text).toContain('der Termin hat 4')
    expect(p.assignments[0].alternatives.length).toBeGreaterThan(0)
  })

  it('zwei Termine am selben Tag: beide werden belegt, mit verschiedenen Workouts', () => {
    // seit 26.12.2026 (Wunsch des Nutzers): zwei Trainings an einem Tag sind erlaubt, damit die Wochenziele erreichbar sind
    const p = plan([slot(14, 7, 'gym', 40), slot(14, 19, 'home', 20)])
    expect(p.assignments[0].option).toBeDefined()
    expect(p.assignments[1].option).toBeDefined()
    expect(p.assignments[1].option!.template.id).not.toBe(p.assignments[0].option!.template.id)
  })

  it('Termin-Stand ergibt sich aus Trainings und Absagen', () => {
    const s = { id: 'a', start: at(15, 19) }
    expect(slotStatus(s, [], [], at(15, 8))).toBe('open')
    expect(slotStatus(s, [], [], at(15, 23))).toBe('open')
    expect(slotStatus(s, [], [], at(16, 8))).toBe('missed')
    expect(slotStatus(s, [{ startedAt: at(15, 18).toISOString() }], [], at(16, 8))).toBe('done')
    expect(slotStatus(s, [], [{ date: at(15, 19).toISOString(), slotId: 'a' }], at(14, 8))).toBe('skipped')
    expect(slotStatus(s, [], [{ date: at(15, 9).toISOString() }], at(15, 10))).toBe('skipped')
  })
})
