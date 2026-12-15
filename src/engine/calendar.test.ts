import { describe, expect, it } from 'vitest'
import { EXAMPLE_TARGETS } from '../seed/example.ts'
import { SEED_EXERCISE_BY_ID } from '../seed/exercises.ts'
import type { Session, SetLog, SkipEvent, Slot } from '../types.ts'
import { addMonths, calendarEntries, longestStreak, monthGrid, monthKey, monthSummary, parseMonth, sessionDigest } from './calendar.ts'
import { dayKey } from './time.ts'

const NOW = new Date(2026, 11, 14, 12) // Montag, 14.12.2026
const names = { templates: new Map([['t-push', 'Push']]), sports: new Map([['pole', 'Pole Dance']]) }
const at = (day: number, hour = 18, month = 11) => new Date(2026, month, day, hour).toISOString()

function session(id: string, day: number, extra: Partial<Session> = {}): Session {
  return {
    id,
    isFreeWorkout: false,
    blockNo: 1,
    isDeload: false,
    startedAt: at(day),
    endedAt: at(day, 19),
    location: 'gym',
    status: 'completed',
    templateName: 'Push',
    plannedExercises: [],
    ...extra,
  }
}

function slot(id: string, day: number, extra: Partial<Slot> = {}): Slot {
  return { id, weekStart: '2026-12-14', start: at(day), location: 'gym', maxMinutes: 45, status: 'planned', ...extra }
}

describe('Kalender', () => {
  it('baut das Monatsraster von Montag bis Sonntag', () => {
    const dec = monthGrid(new Date(2026, 11, 1))
    expect(dec).toHaveLength(5)
    expect(dec[0][0].key).toBe('2026-11-30')
    expect(dec[0][0].inMonth).toBe(false)
    expect(dec[0][1].key).toBe('2026-12-01')
    expect(dec[4][6].key).toBe('2027-01-03')
    // Februar 2027 beginnt an einem Montag und hat genau vier Wochen
    expect(monthGrid(new Date(2027, 1, 1))).toHaveLength(4)
    // März 2026 beginnt an einem Sonntag: sechs Wochen
    expect(monthGrid(new Date(2026, 2, 1))).toHaveLength(6)
    expect(monthGrid(new Date(2026, 2, 15))[0][6].key).toBe('2026-03-01')
  })

  it('rechnet mit Monaten über den Jahreswechsel', () => {
    expect(monthKey(addMonths(new Date(2026, 11, 31), 1))).toBe('2027-01')
    expect(monthKey(addMonths(new Date(2026, 0, 15), -1))).toBe('2025-12')
    expect(monthKey(parseMonth('2026-12-14')!)).toBe('2026-12')
    expect(parseMonth('2026-13')).toBeUndefined()
    expect(parseMonth('quatsch')).toBeUndefined()
  })

  it('ordnet Trainings, offene, verpasste und abgesagte Termine den Tagen zu', () => {
    const sessions = [
      session('s1', 10),
      session('s2', 10, { startedAt: at(10, 8), endedAt: at(10, 9), location: 'home', templateName: 'Home A' }),
      session('s3', 12, { sport: 'pole', templateName: 'Pole Dance', activity: { minutes: 90, effort: 4 } }),
      session('s4', 13, { status: 'running' }),
    ]
    const slots = [
      slot('a', 10), // erledigt: am selben Tag trainiert
      slot('b', 11), // verpasst
      slot('c', 12, { status: 'skipped' }),
      slot('d', 14, { start: at(14, 8) }), // heute, Uhrzeit schon vorbei: noch offen
      slot('e', 16, { assignedTemplateId: 't-push' }),
      slot('f', 17, { sport: 'pole', customName: 'Kurs bei Anna' }),
    ]
    const skips: SkipEvent[] = [{ id: 'k', date: at(12), slotId: 'c', reason: 'krank' }]
    const days = calendarEntries(sessions, slots, skips, names, NOW)

    expect(days.get('2026-12-10')!.map((e) => [e.kind, e.title])).toEqual([
      ['home', 'Home A'],
      ['gym', 'Push'],
    ])
    expect(days.get('2026-12-11')!.map((e) => e.kind)).toEqual(['missed'])
    expect(days.get('2026-12-12')!.map((e) => [e.kind, e.reason, e.minutes])).toEqual([
      ['activity', undefined, 90],
      ['skipped', 'krank', 45],
    ])
    expect(days.has('2026-12-13')).toBe(false) // laufendes Training zählt noch nicht
    expect(days.get(dayKey(NOW))!.map((e) => e.kind)).toEqual(['planned'])
    expect(days.get('2026-12-16')![0].title).toBe('Push')
    expect(days.get('2026-12-17')![0].title).toBe('Kurs bei Anna')
    // der Wochenplaner kennt das Workout eines offenen Termins, ein eigener Name geht trotzdem vor
    const planned = calendarEntries(sessions, slots, skips, { ...names, slots: new Map([['d', 'Pull'], ['f', 'egal']]) }, NOW)
    expect(planned.get(dayKey(NOW))![0].title).toBe('Pull')
    expect(planned.get('2026-12-17')![0].title).toBe('Kurs bei Anna')
  })

  it('fasst den Monat zusammen', () => {
    const sessions = [
      session('s1', 8),
      session('s2', 9, { templateName: 'Pull' }),
      session('s3', 10),
      session('s4', 10, { startedAt: at(10, 8), endedAt: at(10, 8), sport: 'stretching', templateName: 'Stretching', stretch: [{ positionId: 'x', seconds: 600 }] }),
      session('s5', 12, { backfilled: true }),
      session('alt', 30, { startedAt: at(30, 18, 10), endedAt: at(30, 19, 10) }),
    ]
    const days = calendarEntries(sessions, [slot('b', 11), slot('c', 13, { status: 'skipped' })], [], names, NOW)
    const sum = monthSummary(days, NOW)
    expect(sum.count).toBe(5)
    expect(sum.days).toBe(4)
    // drei gemessene Stunden, 10 Minuten Dehnen, das nachgetragene Training ohne Dauer
    expect(sum.minutes).toBe(190)
    expect(sum.missed).toBe(1)
    expect(sum.skipped).toBe(1)
    expect(sum.backfilled).toBe(1)
    expect(sum.byTitle[0]).toEqual({ title: 'Push', count: 3 })
    expect(sum.byKind).toEqual({ gym: 4, stretch: 1 })
    expect(longestStreak(days, NOW)).toBe(3)
    expect(monthSummary(days, new Date(2026, 10, 1)).count).toBe(1)
  })

  it('zählt für ein Training Sätze je Übung und Muskelgruppe', () => {
    const exercises = SEED_EXERCISE_BY_ID
    const log = (n: number, exerciseId: string): SetLog => ({ id: `l${n}`, sessionId: 's', exerciseId, setNumber: n, weightKg: 60, reps: 8, loggedAt: at(10, 18 + n / 100) })
    const digest = sessionDigest([log(1, 'bankdruecken-langhantel'), log(2, 'bankdruecken-langhantel'), log(3, 'beinpresse')], exercises, EXAMPLE_TARGETS)
    expect(digest.sets).toBe(3)
    expect(digest.exercises.map((e) => [e.id, e.sets])).toEqual([
      ['bankdruecken-langhantel', 2],
      ['beinpresse', 1],
    ])
    const brust = EXAMPLE_TARGETS.find((t) => t.muscles.includes('brust'))!
    expect(digest.groups[0]).toMatchObject({ id: brust.id, sets: 2 })
    expect(sessionDigest([], exercises, EXAMPLE_TARGETS)).toEqual({ sets: 0, groups: [], exercises: [] })
  })
})
