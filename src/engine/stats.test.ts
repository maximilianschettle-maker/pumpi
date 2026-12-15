import { describe, expect, it } from 'vitest'
import { EXAMPLE_TARGETS } from '../seed/example.ts'
import { SEED_EXERCISE_BY_ID } from '../seed/exercises.ts'
import type { Session, SetLog, SkipEvent, Slot } from '../types.ts'
import { adherence, averageMuscleLoad, epley, progression, skipAnalysis, weeklyVolume } from './stats.ts'
import { addDays, dayKey, weekStartOf } from './time.ts'

// Mittwoch, 16. Dezember 2026
const NOW = new Date(2026, 11, 16, 12)
const monday = weekStartOf(NOW)
const at = (weeksAgo: number, weekday: number, hour: number) => {
  const d = addDays(monday, -7 * weeksAgo + weekday - 1)
  d.setHours(hour)
  return d
}
let n = 0
const log = (sessionId: string, exerciseId: string, date: Date, weightKg: number, reps: number, setNumber = 1, extra: Partial<SetLog> = {}): SetLog => ({
  id: `l${n++}`,
  sessionId,
  exerciseId,
  setNumber,
  weightKg,
  reps,
  loggedAt: new Date(date.getTime() + setNumber * 60_000).toISOString(),
  ...extra,
})

describe('Progression', () => {
  it('Epley', () => {
    expect(epley(100, 1)).toBe(100)
    expect(epley(90, 10)).toBe(120)
  })

  it('schwerster Satz, 1RM-Schätzung und Bestleistungen je Einheit', () => {
    const x = 'bankdruecken-langhantel'
    const logs = [
      log('a', x, at(3, 1, 7), 80, 8), log('a', x, at(3, 1, 7), 80, 7, 2),
      log('b', x, at(2, 1, 7), 80, 9), log('b', x, at(2, 1, 7), 80, 8, 2),
      log('c', x, at(1, 1, 7), 82.5, 6), log('c', x, at(1, 1, 7), 80, 8, 2),
      log('d', x, at(0, 1, 7), 60, 10, 1, { isDeload: true }),
    ]
    const p = progression(logs, x)
    expect(p.mode).toBe('weight')
    expect(p.points.map((q) => [q.weightKg, q.reps])).toEqual([[80, 8], [80, 9], [82.5, 6]])
    expect(p.points.map((q) => q.est1RM)).toEqual([101.3, 104, 101.3])
    expect(p.points.map((q) => q.isPR)).toEqual([false, true, true]) // 82,5 kg: schwerer als je zuvor
  })

  it('ohne Gewicht zählen die Wiederholungen; über 12 Wdh keine 1RM-Schätzung', () => {
    const p = progression([log('a', 'x', at(2, 1, 7), 0, 10), log('b', 'x', at(1, 1, 7), 0, 12)], 'x')
    expect(p.mode).toBe('reps')
    expect(p.points.map((q) => q.isPR)).toEqual([false, true])
    expect(progression([log('a', 'y', at(1, 1, 7), 20, 15)], 'y').points[0].est1RM).toBeUndefined()
  })
})

describe('Volumen je Woche', () => {
  const logs = [
    log('a', 'bankdruecken-langhantel', at(1, 1, 7), 80, 8), log('a', 'bankdruecken-langhantel', at(1, 1, 7), 80, 8, 2),
    log('b', 'bankdruecken-langhantel', at(0, 1, 7), 80, 8),
  ]
  it('zählt je Kalenderwoche, die laufende am Ende', () => {
    const w = weeklyVolume(logs, SEED_EXERCISE_BY_ID, EXAMPLE_TARGETS, NOW, 3)
    expect(w.map((x) => x.volume.groups.brust)).toEqual([0, 2, 1])
    expect(w.map((x) => x.sessions)).toEqual([0, 1, 1])
    expect(dayKey(w[2].weekStart)).toBe(dayKey(monday))
  })
  it('Durchschnitt pro Woche über einen Zeitraum', () => {
    const avg = averageMuscleLoad(logs, SEED_EXERCISE_BY_ID, addDays(NOW, -13), NOW)
    expect(avg.brust).toBe(1.5)
    expect(avg.trizeps).toBe(0.75)
  })
})

const slot = (id: string, start: Date, location: Slot['location'] = 'gym'): Slot => ({ id, weekStart: dayKey(weekStartOf(start)), start: start.toISOString(), location, maxMinutes: 40, status: 'planned' })
const session = (start: Date): Pick<Session, 'startedAt' | 'status'> => ({ startedAt: start.toISOString(), status: 'completed' })

describe('Adhärenz', () => {
  it('Quote aus Terminen und Trainingstagen, Serie mit ≥ 4 Trainings', () => {
    const slots: Slot[] = []
    const sessions = []
    for (let w = 0; w <= 3; w++) {
      for (const day of [1, 2, 3, 4, 5]) {
        slots.push(slot(`${w}-${day}`, at(w, day, 7)))
        // Woche 3 zurück: nur 2 Trainings; sonst alle bis heute (Mi)
        const happens = w === 3 ? day <= 2 : w > 0 || day <= 3
        if (happens) sessions.push(session(at(w, day, 7)))
      }
    }
    const a = adherence(slots, sessions, NOW)
    expect(a.weeks.map((x) => [x.planned, x.done])).toEqual([[5, 2], [5, 5], [5, 5], [3, 3]])
    expect(a.quote4).toBeCloseTo(15 / 18)
    expect(a.streak).toBe(2) // die laufende Woche hat erst 3, bricht die Serie aber nicht
  })

  it('ohne Termine keine Quote', () => {
    const a = adherence([], [], NOW)
    expect(a.quote4).toBeUndefined()
    expect(a.weeks).toEqual([])
    expect(a.streak).toBe(0)
  })
})

describe('Ausfall-Analyse', () => {
  it('findet das Muster: Do abends zu Hause, meist „Keine Lust"', () => {
    const slots: Slot[] = []
    const sessions = []
    const skips: SkipEvent[] = []
    for (let w = 1; w <= 5; w++) {
      slots.push(slot(`mo${w}`, at(w, 1, 7)), slot(`do${w}`, at(w, 4, 19), 'home'))
      sessions.push(session(at(w, 1, 7)))
      if (w <= 2) skips.push({ id: `k${w}`, date: at(w, 4, 19).toISOString(), slotId: `do${w}`, reason: 'keine_lust', plannedTemplateId: 'std-4' })
      else if (w > 3) sessions.push(session(at(w, 4, 19)))
      // w === 3: einfach nicht trainiert
    }
    const a = skipAnalysis(slots, sessions, skips, NOW)
    expect(a.failed).toBe(3)
    expect(a.total).toBe(10)
    expect(a.bySlot[0]).toMatchObject({ key: { weekday: 4, daypart: 'evening', location: 'home' }, count: 3, total: 5 })
    expect(a.byLocation[0]).toMatchObject({ key: 'home', count: 3, total: 5 })
    expect(a.byReason[0]).toMatchObject({ key: 'keine_lust', count: 2 })
    expect(a.byTemplate[0]).toMatchObject({ key: 'std-4', count: 2 })
    expect(a.summary).toBe('Du lässt Do abends (Home) in 60 % der Wochen ausfallen, meist „Keine Lust".')
  })

  it('ohne Ausfälle und ohne Daten', () => {
    expect(skipAnalysis([], [], [], NOW).summary).toContain('Noch keine vergangenen Termine')
    expect(skipAnalysis([slot('a', at(1, 1, 7))], [session(at(1, 1, 7))], [], NOW).summary).toBe('Kein Termin ist ausgefallen.')
  })
})
