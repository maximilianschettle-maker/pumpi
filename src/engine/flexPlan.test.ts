import { describe, expect, it } from 'vitest'
import { FLEX_EXERCISES, FLEX_EXERCISE_BY_ID, FLEX_TEMPLATES } from '../sports/flex.ts'
import { FLEX_GOAL_BY_ID } from '../sports/goals.ts'
import { FLEX_PHASES, type FlexMeasure, type MuscleId } from '../types.ts'
import { FLEX_GEAR, flexMinutes, flexNeeds, groupByPhase, usesGear } from './flex.ts'
import { FLEX_PATTERNS, applyLocks, flexAlternative, flexCandidates, flexInsights, flexLocksOf, generateFlex, lockReason, planFlexWeek, suggestFlexWorkout, tiredMuscles } from './flexPlan.ts'

const gen = (minutes: number, goalIds: string[], extra: Partial<Parameters<typeof generateFlex>[0]> = {}) =>
  generateFlex({ minutes, goals: goalIds.map((g) => FLEX_GOAL_BY_ID.get(g)!), templates: FLEX_TEMPLATES, exercises: FLEX_EXERCISE_BY_ID, ...extra })

describe('Sperren', () => {
  it('jedes Bewegungsmuster trifft mindestens zwei Übungen, aber nicht alle', () => {
    for (const p of FLEX_PATTERNS) {
      const hit = FLEX_EXERCISES.filter((e) => p.test(e)).length
      expect(hit, p.id).toBeGreaterThanOrEqual(2)
      expect(hit, p.id).toBeLessThan(FLEX_EXERCISES.length / 2)
    }
  })

  it('eine gesperrte Übung wird ersetzt oder entfällt; der Ersatz ist frei, nicht schwerer und aus derselben Region', () => {
    const split = FLEX_TEMPLATES.find((t) => t.id === 'flex-laengsspagat-intensiv')!
    const locks = { exercises: ['flex-couch-stretch'], patterns: ['spagat'] }
    const r = applyLocks(split.exercises, FLEX_EXERCISE_BY_ID, locks)
    expect(r.changes.length).toBeGreaterThan(1)
    for (const te of r.list) expect(lockReason(FLEX_EXERCISE_BY_ID.get(te.exerciseId)!, locks), te.exerciseId).toBeUndefined()
    expect(new Set(r.list.map((te) => te.exerciseId)).size).toBe(r.list.length)
    for (const c of r.changes) {
      if (!c.to) continue
      const from = FLEX_EXERCISE_BY_ID.get(c.from)!
      const to = FLEX_EXERCISE_BY_ID.get(c.to)!
      expect(to.flex!.region).toBe(from.flex!.region)
      expect(to.flex!.level).toBeLessThanOrEqual(from.flex!.level)
    }
    expect(applyLocks(split.exercises, FLEX_EXERCISE_BY_ID, undefined).list).toBe(split.exercises)
  })

  it('ohne passenden Ersatz gibt es keinen', () => {
    const ex = FLEX_EXERCISE_BY_ID.get('flex-couch-stretch')!
    expect(flexAlternative(ex, [ex], undefined, new Set())).toBeUndefined()
  })
})

describe('Generator', () => {
  it('trifft die gewünschte Zeit ungefähr, hält die Phasen-Reihenfolge und beginnt mit dem Warm-up', () => {
    for (const minutes of [20, 30, 45]) {
      for (const goals of [['pancake'], ['arabesque', 'developpe'], ['press-to-handstand'], []]) {
        const g = gen(minutes, goals)
        const got = flexMinutes(g, FLEX_EXERCISE_BY_ID)
        expect(got, `${minutes} Min., ${goals.join('+')}: ${got}`).toBeGreaterThanOrEqual(minutes * 0.8)
        expect(got, `${minutes} Min., ${goals.join('+')}: ${got}`).toBeLessThanOrEqual(minutes * 1.15)
        expect(g.exercises[0].phase).toBe('warmup')
        const order = groupByPhase(g.exercises).map((x) => FLEX_PHASES.indexOf(x.phase!))
        expect(order).toEqual([...order].sort((a, b) => a - b))
        expect(new Set(g.exercises.map((te) => te.exerciseId)).size).toBe(g.exercises.length)
        for (const te of g.exercises) expect(te.sets >= 1 && te.sets <= 4).toBe(true)
      }
    }
  })

  it('nimmt die Übungen aus den Workouts der Schwerpunkte', () => {
    const goal = FLEX_GOAL_BY_ID.get('pancake')!
    const allowed = new Set(FLEX_TEMPLATES.filter((t) => goal.workouts.includes(t.id)).flatMap((t) => t.exercises.map((te) => te.exerciseId)))
    for (const te of gen(30, ['pancake']).exercises) expect(allowed.has(te.exerciseId), te.exerciseId).toBe(true)
  })

  it('lässt Gesperrtes, zu Schweres und fordernde Übungen für müde Muskeln draußen und sagt es', () => {
    const locks = { exercises: [], patterns: ['handstuetz'] }
    const g = gen(35, ['press-to-handstand'], { locks, maxLevel: 2, blocked: new Set<MuscleId>(['hueftbeuger']) })
    expect(g.notes.length).toBe(3)
    for (const te of g.exercises) {
      const ex = FLEX_EXERCISE_BY_ID.get(te.exerciseId)!
      expect(lockReason(ex, locks), ex.id).toBeUndefined()
      expect(ex.flex!.level, ex.id).toBeLessThanOrEqual(2)
      if (ex.flex!.load >= 3) expect(ex.primaryMuscles, ex.id).not.toContain('hueftbeuger')
    }
  })
})

describe('Abstimmung und Hinweise', () => {
  const basics = FLEX_TEMPLATES.find((t) => t.id === 'flex-compression-basics')!
  const split = FLEX_TEMPLATES.find((t) => t.id === 'flex-laengsspagat-intensiv')!

  it('müde Muskeln: nur fordernde Übungen zählen', () => {
    expect(tiredMuscles(basics.exercises, FLEX_EXERCISE_BY_ID, new Set<MuscleId>(['hueftbeuger']))).toEqual(['hueftbeuger'])
    expect(tiredMuscles(basics.exercises, FLEX_EXERCISE_BY_ID, new Set<MuscleId>(['brust']))).toEqual([])
  })

  it('Vorschlag: was am längsten nicht dran war und keine müden Muskeln fordert', () => {
    const sessions = [{ templateId: basics.id, startedAt: '2026-12-20T10:00:00.000Z', status: 'completed' as const }]
    expect(suggestFlexWorkout([basics, split], sessions, FLEX_EXERCISE_BY_ID, new Set())!.id).toBe(split.id)
    expect(suggestFlexWorkout([basics, split], [], FLEX_EXERCISE_BY_ID, new Set<MuscleId>(['hamstrings']))!.id).toBe(basics.id)
    expect(suggestFlexWorkout([basics], [], FLEX_EXERCISE_BY_ID, new Set<MuscleId>(['hueftbeuger']))).toBeUndefined()
  })

  it('Hinweise: Startwert, alter Messwert, schwächere Seite, Stillstand, zu starkes Dehnen', () => {
    const now = new Date('2026-12-26T12:00:00.000Z')
    const m = (goalId: string, value: number, day: string, side?: 'links' | 'rechts'): FlexMeasure => ({ id: `${goalId}${day}${side}`, goalId, at: `2026-${day}T10:00:00.000Z`, value, side })
    const goals = ['pancake', 'seitspagat', 'arabesque', 'pike'].map((g) => FLEX_GOAL_BY_ID.get(g)!)
    const measures = [m('seitspagat', 30, '11-01'), m('arabesque', 95, '12-20', 'links'), m('arabesque', 60, '12-20', 'rechts'), m('pike', 20, '12-01'), m('pike', 20, '12-10'), m('pike', 21, '12-20')]
    const logs = [1, 2, 3, 4].map((i) => ({ exerciseId: 'flex-halber-spagat', feel: 3 as const, loggedAt: `2026-12-2${i}T10:00:00.000Z` }))
    const ids = flexInsights(goals, measures, logs, FLEX_EXERCISE_BY_ID, now).map((x) => x.id)
    expect(ids).toEqual(['start-pancake', 'alt-seitspagat', 'seite-arabesque', 'stillstand-pike', 'zu-stark'])
    expect(flexInsights([], [], [], FLEX_EXERCISE_BY_ID, now)).toEqual([])
  })
})

describe('Zubehör', () => {
  const needs = (id: string) => flexNeeds(FLEX_EXERCISE_BY_ID.get(id)!)

  it('jedes Zubehör wird von mindestens einer Übung genutzt, die meisten Übungen brauchen keins', () => {
    for (const g of FLEX_GEAR) expect(FLEX_EXERCISES.filter((e) => usesGear(e, g.id)).length, g.id).toBeGreaterThan(0)
    // die Pole-Übungen brauchen naturgemäß die Stange: gemessen wird am übrigen Bestand
    const rest = FLEX_EXERCISES.filter((e) => !e.id.startsWith('flex-pole'))
    expect(rest.filter((e) => flexNeeds(e).length === 0).length).toBeGreaterThan(rest.length / 2)
  })

  it('„Wand oder Stuhllehne" ist eine Auswahl: die Übung entfällt erst, wenn beides fehlt', () => {
    expect(needs('flex-beinpendel')).toEqual([['wand', 'stuhl']])
    const ex = FLEX_EXERCISE_BY_ID.get('flex-beinpendel')!
    expect(lockReason(ex, { exercises: [], patterns: [], noGear: ['wand'] })).toBeUndefined()
    expect(lockReason(ex, { exercises: [], patterns: [], noGear: ['wand', 'stuhl'] })).toMatch(/^braucht: /)
    expect(needs('flex-couch-stretch')).toEqual([['wand']])
  })

  it('fehlt Zubehör, bleiben die Übungen dafür aus Vorschau und Generator draußen', () => {
    const locks = { exercises: [], patterns: [], noGear: ['wand', 'stuhl', 'bloecke'] }
    const split = FLEX_TEMPLATES.find((t) => t.id === 'flex-laengsspagat-intensiv')!
    const r = applyLocks(split.exercises, FLEX_EXERCISE_BY_ID, locks)
    expect(r.changes.some((c) => c.reason.startsWith('braucht: '))).toBe(true)
    for (const te of [...r.list, ...gen(40, ['press-to-handstand'], { locks }).exercises]) expect(lockReason(FLEX_EXERCISE_BY_ID.get(te.exerciseId)!, locks), te.exerciseId).toBeUndefined()
  })
})

describe('Abwählen und Favoriten', () => {
  const split = FLEX_TEMPLATES.find((t) => t.id === 'flex-laengsspagat-intensiv')!
  const now = new Date('2026-12-30T12:00:00.000Z')

  it('abgewählte Übungen fallen aus Workout und Generator, abgelaufene Pausen nicht', () => {
    const id = split.exercises[3].exerciseId
    const locks = flexLocksOf({ exerciseMutes: { [id]: 'immer', 'flex-katze-kuh': '2026-12-01T00:00:00.000Z' } }, now)
    expect(locks.muted).toEqual([id])
    expect(lockReason(FLEX_EXERCISE_BY_ID.get(id)!, locks)).toBe('abgewählt')
    const r = applyLocks(split.exercises, FLEX_EXERCISE_BY_ID, locks)
    expect(r.list.some((te) => te.exerciseId === id)).toBe(false)
    expect(r.changes).toHaveLength(1)
    expect(gen(40, ['laengsspagat-links'], { locks }).exercises.some((te) => te.exerciseId === id)).toBe(false)
    expect(flexLocksOf({}, now).muted).toBeUndefined()
  })
})

describe('Flexibility-Termine im Wochenplan', () => {
  const day = (d: number) => new Date(2026, 11, d, 18, 0)
  const slots = [21, 23, 25].map((d) => ({ id: `s${d}`, start: day(d), maxMinutes: 45 }))
  const goals = ['pancake', 'laengsspagat-links'].map((g) => FLEX_GOAL_BY_ID.get(g)!)

  it('gewählt wird aus den Workouts der Ziele; ohne Ziele aus allem, was zur Erfahrung passt', () => {
    const focus = flexCandidates(FLEX_TEMPLATES, goals, FLEX_EXERCISE_BY_ID)
    expect(new Set(focus.map((t) => t.id))).toEqual(new Set(goals.flatMap((g) => g.workouts)))
    const easy = flexCandidates(FLEX_TEMPLATES, [], FLEX_EXERCISE_BY_ID, 2)
    expect(easy.length).toBeGreaterThan(0)
    expect(easy.length).toBeLessThan(FLEX_TEMPLATES.length)
    expect(flexCandidates(FLEX_TEMPLATES, [], FLEX_EXERCISE_BY_ID)).toHaveLength(FLEX_TEMPLATES.length)
  })

  it('jeder Termin bekommt ein Workout, reihum und zuerst, was am längsten nicht dran war', () => {
    const focus = flexCandidates(FLEX_TEMPLATES, goals, FLEX_EXERCISE_BY_ID)
    const done = [{ templateId: focus[0].id, startedAt: '2026-12-19T10:00:00.000Z', status: 'completed' as const }]
    const plan = planFlexWeek(slots, focus, done, FLEX_EXERCISE_BY_ID)
    expect([...plan.keys()]).toEqual(['s21', 's23', 's25'])
    const ids = [...plan.values()].map((t) => t.id)
    expect(new Set(ids).size).toBe(Math.min(3, focus.length))
    expect(ids[0]).not.toBe(focus[0].id)
    expect(planFlexWeek(slots, [], [], FLEX_EXERCISE_BY_ID).size).toBe(0)
  })

  it('heute weicht der Plan müden Muskeln aus, spätere Termine nicht', () => {
    const basics = FLEX_TEMPLATES.find((t) => t.id === 'flex-compression-basics')!
    const split = FLEX_TEMPLATES.find((t) => t.id === 'flex-laengsspagat-intensiv')!
    const tired = new Set<MuscleId>(['hamstrings'])
    const two = [{ id: 'heute', start: day(21), maxMinutes: 45 }, { id: 'spaeter', start: day(23), maxMinutes: 45 }]
    // ohne müde Muskeln: der Spagat ist an der Reihe
    expect(planFlexWeek(two, [split, basics], [], FLEX_EXERCISE_BY_ID, { now: day(21), blocked: new Set() }).get('heute')!.id).toBe(split.id)
    const plan = planFlexWeek(two, [split, basics], [], FLEX_EXERCISE_BY_ID, { now: day(21), blocked: tired })
    expect(plan.get('heute')!.id).toBe(basics.id)
    expect(plan.get('spaeter')!.id).toBe(split.id)
    // fordern alle müde Muskeln, bleibt die Reihenfolge
    expect(planFlexWeek(two, [split], [], FLEX_EXERCISE_BY_ID, { now: day(21), blocked: tired }).get('heute')!.id).toBe(split.id)
  })

  it('in einen kurzen Termin kommt nur, was in die Zeit passt', () => {
    const plan = planFlexWeek([{ id: 'kurz', start: day(21), maxMinutes: 20 }], FLEX_TEMPLATES, [], FLEX_EXERCISE_BY_ID)
    expect(flexMinutes(plan.get('kurz')!, FLEX_EXERCISE_BY_ID)).toBeLessThanOrEqual(30)
  })
})
