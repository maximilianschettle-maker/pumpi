import { describe, expect, it } from 'vitest'
import { SEED_SETTINGS } from '../seed/defaults.ts'
import { EXAMPLE_AVAILABILITY, EXAMPLE_TARGETS } from '../seed/example.ts'
import { SEED_EXERCISE_BY_ID } from '../seed/exercises.ts'
import { SEED_TEMPLATES } from '../seed/templates.seed.ts'
import type { Session, SetLog, Settings, SkipEvent, Slot, Tip } from '../types.ts'
import { deloadActive, deloadAfterFinish, deloadExercises, deloadWeight } from './block.ts'
import { exerciseHistory, isPlateau } from './progression.ts'
import { directTip, nextTip, type TipInput } from './tips.ts'
import { addDays, dayKey, weekStartOf } from './time.ts'

// Mittwoch, 16. Dezember 2026, Ortszeit
const NOW = new Date(2026, 11, 16, 12)
const tpl = (id: string) => SEED_TEMPLATES.find((t) => t.id === id)!

let n = 0
/** Ein beendetes Training nach Vorlage; `reps`/`kg` für alle Sätze gleich. */
function train(id: string, start: Date, reps = 8, kg = 50, extra: Partial<Session> = {}) {
  const sid = `s${n++}`
  const session: Session = {
    id: sid,
    templateId: id,
    templateName: tpl(id).name,
    isFreeWorkout: false,
    blockNo: 1,
    isDeload: false,
    startedAt: start.toISOString(),
    endedAt: new Date(start.getTime() + 30 * 60_000).toISOString(),
    location: tpl(id).location,
    status: 'completed',
    plannedExercises: [],
    ...extra,
  }
  const logs: SetLog[] = []
  let minute = 1
  for (const te of tpl(id).exercises) {
    for (let set = 1; set <= te.sets; set++) {
      logs.push({ id: `${sid}:${te.exerciseId}:${set}`, sessionId: sid, exerciseId: te.exerciseId, setNumber: set, weightKg: kg, reps, loggedAt: new Date(start.getTime() + minute++ * 60_000).toISOString() })
    }
  }
  return { session, logs }
}

function input(parts: { session: Session; logs: SetLog[] }[], extra: Partial<TipInput> = {}): TipInput {
  return {
    now: NOW,
    exercises: SEED_EXERCISE_BY_ID,
    templates: SEED_TEMPLATES,
    targets: EXAMPLE_TARGETS,
    settings: SEED_SETTINGS,
    logs: parts.flatMap((p) => p.logs),
    sessions: parts.map((p) => p.session),
    slots: [],
    skips: [],
    tips: [],
    availability: EXAMPLE_AVAILABILITY,
    ...extra,
  }
}

const monday = weekStartOf(NOW)
const at = (weeksAgo: number, weekday: number, hour: number) => {
  const d = addDays(monday, -7 * weeksAgo + weekday - 1)
  d.setHours(hour)
  return d
}

describe('Plateau', () => {
  const logs = (values: [number, number][]) =>
    values.flatMap(([kg, reps], i) => [1, 2].map((set): SetLog => ({ id: `${i}:${set}`, sessionId: `p${i}`, exerciseId: 'x', setNumber: set, weightKg: kg, reps, loggedAt: new Date(2026, 10, 1 + i, 7, set).toISOString() })))

  it('3 Einheiten in Folge ohne mehr Gewicht oder Wiederholungen', () => {
    expect(isPlateau(exerciseHistory(logs([[80, 8], [80, 8], [80, 7], [80, 8]]), 'x'))).toBe(false) // zuletzt wieder mehr
    expect(isPlateau(exerciseHistory(logs([[80, 8], [80, 8], [80, 8], [80, 8]]), 'x'))).toBe(true)
    expect(isPlateau(exerciseHistory(logs([[80, 8], [80, 8], [80, 8]]), 'x'))).toBe(false) // zu wenig Historie
  })

  it('mehr Gewicht bei weniger Wiederholungen ist Fortschritt', () => {
    expect(isPlateau(exerciseHistory(logs([[80, 10], [80, 10], [80, 10], [82.5, 6]]), 'x'))).toBe(false)
  })

  it('Deload-Einheiten zählen nicht mit', () => {
    const l = logs([[80, 8], [80, 9], [80, 9], [80, 4]])
    l.filter((x) => x.sessionId === 'p3').forEach((x) => (x.isDeload = true))
    expect(isPlateau(exerciseHistory(l, 'x'))).toBe(false)
  })
})

describe('Block-Ende → Deload', () => {
  const settings: Settings = { ...SEED_SETTINGS, blockLengthSessions: 30 }

  it('startet nach dem 30. Training eine Woche Deload, genau einmal', () => {
    expect(deloadAfterFinish(29, settings, NOW)).toBeUndefined()
    const d = deloadAfterFinish(30, settings, NOW)!
    expect(d.deloadForBlock).toBe(1)
    expect(dayKey(new Date(d.deloadUntil!))).toBe(dayKey(addDays(NOW, 7)))
    expect(deloadAfterFinish(30, { ...settings, ...d }, NOW)).toBeUndefined()
    expect(deloadAfterFinish(60, { ...settings, ...d }, NOW)?.deloadForBlock).toBe(2)
  })

  it('läuft bis zum Enddatum', () => {
    const until = addDays(NOW, 7).toISOString()
    expect(deloadActive({ deloadUntil: until }, addDays(NOW, 6))).toBe(true)
    expect(deloadActive({ deloadUntil: until }, addDays(NOW, 8))).toBe(false)
    expect(deloadActive({}, NOW)).toBe(false)
  })

  it('1 Satz bei gleichem Gewicht oder halbes Gewicht', () => {
    const list = tpl('std-1').exercises
    expect(deloadExercises(list, 'oneSet').every((te) => te.sets === 1)).toBe(true)
    expect(deloadExercises(list, 'halfWeight')).toEqual(list)
    expect(deloadWeight(80, 'oneSet', 2.5)).toBe(80)
    expect(deloadWeight(85, 'halfWeight', 2.5)).toBe(42.5)
    expect(deloadWeight(1, 'halfWeight', 1)).toBe(1)
  })
})

describe('Tipps', () => {
  it('ohne Historie kein Tipp', () => {
    expect(nextTip(input([]))).toBeUndefined()
  })

  it('Schwachstelle: Muskelgruppe 3 Wochen in Folge rot', () => {
    // drei Wochen nur Oberkörper im Gym: Beine bleiben bei null
    const parts = [1, 2, 3].flatMap((w) => [train('std-1', at(w, 1, 7), 8 + (3 - w)), train('std-1', at(w, 4, 7), 9 + (3 - w))])
    const tip = nextTip(input(parts))!
    expect(tip.type).toBe('weak')
    expect(tip.text).toContain('3 Wochen in Folge unter dem Minimum')
    const template = tpl(tip.data.templateId)
    expect(template.exercises.length).toBeGreaterThan(0)
  })

  it('höchstens ein Tipp pro Woche und keiner, solange einer offen ist', () => {
    const parts = [1, 2, 3].flatMap((w) => [train('std-1', at(w, 1, 7)), train('std-1', at(w, 4, 7))])
    const tip = (status: Tip['status'], date: Date): Tip => ({ id: 't', date: date.toISOString(), type: 'variety', key: 'variety:x', text: '', status })
    expect(nextTip(input(parts, { tips: [tip('dismissed', addDays(monday, 1))] }))).toBeUndefined()
    expect(nextTip(input(parts, { tips: [tip('open', addDays(monday, -20))] }))).toBeUndefined()
    expect(nextTip(input(parts, { tips: [tip('dismissed', addDays(monday, -3))] }))).toBeDefined()
  })

  it('ein abgelehnter Tipp kommt nicht gleich wieder', () => {
    const parts = [1, 2, 3].flatMap((w) => [train('std-1', at(w, 1, 7)), train('std-1', at(w, 4, 7))])
    const first = nextTip(input(parts))!
    const old: Tip = { id: 't', date: addDays(monday, -3).toISOString(), type: first.type, key: first.key, text: first.text, status: 'dismissed' }
    expect(nextTip(input(parts, { tips: [old] }))?.key).not.toBe(first.key)
  })

  it('in der Deload-Woche pausieren die Tipps', () => {
    const parts = [1, 2, 3].flatMap((w) => [train('std-1', at(w, 1, 7)), train('std-1', at(w, 4, 7))])
    expect(nextTip(input(parts, { settings: { ...SEED_SETTINGS, deloadUntil: addDays(NOW, 3).toISOString() } }))).toBeUndefined()
  })

  it('Ausfall-Muster: Do abends fällt oft aus → Termin kürzen', () => {
    const slots: Slot[] = []
    const skips: SkipEvent[] = []
    const parts = []
    for (let w = 1; w <= 5; w++) {
      const mon: Slot = { id: `mo${w}`, weekStart: dayKey(addDays(monday, -7 * w)), start: at(w, 1, 7).toISOString(), location: 'gym', maxMinutes: 40, status: 'planned' }
      const thu: Slot = { id: `do${w}`, weekStart: mon.weekStart, start: at(w, 4, 19).toISOString(), location: 'home', maxMinutes: 20, status: 'planned' }
      slots.push(mon, thu)
      parts.push(train('std-3', at(w, 1, 7), 8 + (5 - w)))
      if (w <= 3) skips.push({ id: `k${w}`, date: thu.start, slotId: thu.id, reason: w === 1 ? 'muede' : 'keine_lust' })
      else parts.push(train('std-4', at(w, 4, 19), 8 + (5 - w)))
    }
    const tip = nextTip(input(parts, { slots, skips, targets: [] }))!
    expect(tip.type).toBe('skip')
    expect(tip.text).toContain('Do abends ist 3 von 5 Mal ausgefallen, meist „Keine Lust"')
    expect(tip.data).toEqual({ weekday: '4', time: '19:00', location: 'home', minutes: '15' })
  })

  it('Abwechslung: seit Wochen dieselben Workouts', () => {
    const parts = [0, 1, 2, 3].flatMap((w) => [train('std-1', at(w, 1, 7), 8 + (3 - w)), train('std-3', at(w, 2, 7), 8 + (3 - w))]).filter((p) => new Date(p.session.startedAt) < NOW)
    const tip = nextTip(input(parts, { targets: EXAMPLE_TARGETS.map((t) => ({ ...t, minimum: 0 })) }))!
    expect(tip.type).toBe('variety')
    const suggested = tpl(tip.data.templateId)
    expect(suggested.location).toBe('gym')
    expect(suggested.isStandard).toBe(false)
    expect(tip.text).toContain(`statt „${tpl(tip.data.insteadOf).name}"`)
  })

  it('Übungstausch: zu Beginn eines neuen Blocks, wenn eine Übung stagniert', () => {
    // Block-Länge 8: acht Trainings mit immer gleichen Werten, der neue Block hat begonnen
    const parts = Array.from({ length: 8 }, (_, i) => train('std-1', addDays(NOW, -3 * (i + 1))))
    const settings = { ...SEED_SETTINGS, blockLengthSessions: 8 }
    const tip = nextTip(input(parts, { settings }))!
    expect(tip.type).toBe('swap')
    const from = SEED_EXERCISE_BY_ID.get(tip.data.exerciseId)!
    const to = SEED_EXERCISE_BY_ID.get(tip.data.replacementId)!
    expect(to.primaryMuscles).toContain(from.primaryMuscles[0])
    expect(from.isStaple).toBe(false)
    // mitten im Block kein Tausch
    expect(nextTip(input(parts, { settings: SEED_SETTINGS }))?.type).not.toBe('swap')
  })
})

describe('Tipp: Arme nur nebenbei', () => {
  // drei volle Wochen, je zweimal „Beine + Drücken": Trizeps arbeitet nur beim Drücken mit
  const weeks = [1, 2, 3].flatMap((w) => [train('std-3', addDays(weekStartOf(NOW), -7 * w + 1)), train('std-3', addDays(weekStartOf(NOW), -7 * w + 4))])

  it('schlägt eine Isolationsübung vor, wenn Trizeps ohne direkte Sätze über dem Minimum liegt', () => {
    const tip = directTip(input(weeks)).find((d) => d.key === 'direct:trizeps')
    expect(tip).toBeDefined()
    const exercise = SEED_EXERCISE_BY_ID.get(tip!.data.exerciseId)!
    expect(exercise.type).toBe('isolation')
    expect(exercise.primaryMuscles).toContain('trizeps')
    const template = tpl(tip!.data.templateId)
    expect(exercise.locations).toContain(template.location)
    expect(template.exercises.some((te) => te.exerciseId === exercise.id)).toBe(false)
  })

  it('schweigt, wenn genug direkte Sätze dabei sind', () => {
    const more = [1, 2, 3].flatMap((w) => [train('std-1', addDays(weekStartOf(NOW), -7 * w + 2)), train('std-4', addDays(weekStartOf(NOW), -7 * w + 3))])
    expect(directTip(input([...weeks, ...more])).some((d) => d.key === 'direct:trizeps')).toBe(false)
  })
})
