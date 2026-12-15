import { describe, expect, it } from 'vitest'
import { SEED_SETTINGS } from '../seed/defaults.ts'
import { EXAMPLE_TARGETS } from '../seed/example.ts'
import { SEED_EXERCISES, SEED_EXERCISE_BY_ID } from '../seed/exercises.ts'
import type { Session, SetLog } from '../types.ts'
import { WorkoutAnswer, WorkoutRequest } from './contract.ts'
import { reviewFacts } from './facts.ts'
import { MAX_SETS, checkWorkout, workoutRequest } from './workout.ts'

const NOW = new Date(2026, 11, 16, 21)

describe('KI: Workout aus Text', () => {
  it('die Anfrage passt zum Vertrag und nennt Muskeln auf Deutsch', () => {
    const req = workoutRequest('  20 Minuten Brust zu Hause ', SEED_EXERCISES, EXAMPLE_TARGETS, { groups: { brust: 4 }, muscles: {} } as never, [{ muscle: 'ruecken_lat' }, { muscle: 'ruecken_lat' }])
    expect(WorkoutRequest.safeParse(req).success).toBe(true)
    expect(req.text).toBe('20 Minuten Brust zu Hause')
    expect(req.status.blocked).toEqual(['Lat'])
    expect(req.status.volume.find((v) => v.label === 'Brust')).toMatchObject({ sets: 4 })
    expect(req.pool.find((p) => p.id === 'bankdruecken-langhantel')!.primary).toContain('Brust')
  })

  it('die Antwort wird gegen den Bestand geprüft, bevor etwas übernommen wird', () => {
    const answer = WorkoutAnswer.parse({
      name: '  Brust und Trizeps zu Hause, kurz und knackig, mit Weste  ',
      location: 'home',
      note: ' ok ',
      exercises: [
        { exerciseId: 'liegestuetze-weste', sets: 9, repMin: 8, repMax: 15 },
        { exerciseId: 'gibt-es-nicht', sets: 2, repMin: 8, repMax: 12 },
        { exerciseId: 'liegestuetze-weste', sets: 2, repMin: 8, repMax: 12 },
        { exerciseId: 'bankdruecken-langhantel', sets: 2, repMin: 6, repMax: 10 },
        { exerciseId: 'dips-zwischen-stuehlen-weste', sets: 2, repMin: 20, repMax: 5 },
      ],
    })
    const w = checkWorkout(answer, SEED_EXERCISES)
    expect(w.exercises).toEqual([
      // zu viele Sätze werden begrenzt, die doppelte Übung zählt einmal
      { exerciseId: 'liegestuetze-weste', sets: MAX_SETS, repMin: 8, repMax: 15 },
      // unsinniger Wdh-Bereich: zurück auf die Werte der Übung
      { exerciseId: 'dips-zwischen-stuehlen-weste', sets: 2, repMin: 6, repMax: 12 },
    ])
    expect(w.dropped.join(' ')).toContain('die es in deinem Bestand nicht gibt')
    expect(w.dropped.join(' ')).toContain('geht am gewählten Ort nicht')
    expect(w.name.length).toBeLessThanOrEqual(40)
    expect(w.note).toBe('ok')
  })

  it('eine Antwort in falscher Form fällt schon am Vertrag durch', () => {
    expect(WorkoutAnswer.safeParse({ name: 'x', location: 'park', exercises: [], note: '' }).success).toBe(false)
    expect(WorkoutAnswer.safeParse({ name: 'x', location: 'gym', exercises: [{ exerciseId: 'a' }], note: '' }).success).toBe(false)
  })
})

describe('KI: Fakten für den Wochenrückblick', () => {
  it('zählt nur die letzten 7 Tage und trennt Krafttraining von Einheiten', () => {
    const at = (day: number, hour: number) => new Date(2026, 11, day, hour).toISOString()
    const session = (id: string, day: number, extra: Partial<Session> = {}): Session => ({ id, isFreeWorkout: false, blockNo: 1, isDeload: false, startedAt: at(day, 7), endedAt: at(day, 8), location: 'gym', status: 'completed', plannedExercises: [], templateName: 'Oberkörper', ...extra })
    const log = (n: number, day: number): SetLog => ({ id: `l${n}`, sessionId: 'a', exerciseId: 'bankdruecken-langhantel', setNumber: n, weightKg: 80, reps: 8, loggedAt: at(day, 7) })
    const facts = reviewFacts({
      now: NOW,
      logs: [log(1, 15), log(2, 15), log(3, 2)],
      sessions: [session('a', 15), session('alt', 2), session('p', 14, { sport: 'pole', activity: { minutes: 90, effort: 4 }, templateName: 'Pole Dance' })],
      skips: [{ id: 's', date: at(16, 7), reason: 'keine_lust', plannedTemplateId: 'std-3' }, { id: 'alt', date: at(1, 7), reason: 'zeit' }],
      slots: [15, 16, 2].map((d) => ({ id: `t${d}`, weekStart: '', start: at(d, 7), location: 'gym' as const, maxMinutes: 40, status: 'planned' as const })),
      exercises: SEED_EXERCISE_BY_ID,
      targets: EXAMPLE_TARGETS,
      templateName: () => 'Beine + Drücken',
      block: { blockNo: 1, done: 2, length: SEED_SETTINGS.blockLengthSessions },
      deload: false,
    }) as { volumen: { gruppe: string; saetze: number; ampel: string }[]; trainings: { art: string; minuten: number }[]; termine: unknown; ausgelassen: unknown[] }
    expect(facts.volumen.find((v) => v.gruppe === 'Brust')).toMatchObject({ saetze: 2, ampel: 'rot' })
    expect(facts.trainings.map((t) => t.art)).toEqual(['Einheit', 'Krafttraining'])
    expect(facts.trainings[0].minuten).toBe(90)
    expect(facts.termine).toEqual({ geplant: 2, mitTraining: 1 })
    expect(facts.ausgelassen).toEqual([{ tag: expect.any(String), grund: 'Keine Lust', geplant: 'Beine + Drücken' }])
    expect(JSON.stringify(facts).length).toBeLessThan(5000)
  })
})
