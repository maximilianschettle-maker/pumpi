import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { SEED_EXERCISE_BY_ID } from '../seed/exercises.ts'
import { STANDARD_TEMPLATES } from '../seed/templates.seed.ts'
import { PumpiDB } from './schema.ts'
import { ensureSeeded } from './seed.ts'
import {
  abortSession,
  addSet,
  deleteSession,
  finishSession,
  logSet,
  replaceExercise,
  runningSession,
  skipExercise,
  skipToday,
  startFreeSession,
  startSession,
  unskipToday,
  addExercise,
  unlogSet,
  setWarmup,
  toggleWarmupItem,
  warmupDoneMinutes,
} from './sessions.ts'

let n = 0
let db: PumpiDB
const start = () => startSession(db, STANDARD_TEMPLATES[2], SEED_EXERCISE_BY_ID, new Date('2026-12-09T07:00:00Z'))

beforeEach(async () => {
  db = new PumpiDB(`sessions-${n++}`)
  await ensureSeeded(db)
})

describe('Workout', () => {
  it('startet mit einem Schnappschuss der Vorlage und läuft nur einmal gleichzeitig', async () => {
    const s = await start()
    expect(s.plannedExercises.map((p) => p.name).slice(0, 2)).toEqual(['Kniebeuge (Langhantel)', 'Rumänisches Kreuzheben (Langhantel)'])
    const again = await startSession(db, STANDARD_TEMPLATES[0], SEED_EXERCISE_BY_ID)
    expect(again.id).toBe(s.id)
    expect(await db.sessions.count()).toBe(1)
  })

  it('loggt Sätze, überschreibt denselben Satz und nimmt ihn zurück', async () => {
    const s = await start()
    const a = await logSet(db, s, 'kniebeuge-langhantel', 1, { weightKg: 100, reps: 6 })
    await logSet(db, s, 'kniebeuge-langhantel', 1, { weightKg: 100, reps: 7 })
    expect(await db.setLogs.count()).toBe(1)
    expect((await db.setLogs.get(a.id))?.reps).toBe(7)
    await unlogSet(db, a.id)
    expect(await db.setLogs.count()).toBe(0)
  })

  it('überspringen, Zusatzsatz und ersetzen verändern nur diese Einheit', async () => {
    const s = await start()
    await skipExercise(db, s.id, 'beinstrecker', true)
    await addSet(db, s.id, 'kniebeuge-langhantel')
    await replaceExercise(db, s.id, 'bankdruecken-langhantel', SEED_EXERCISE_BY_ID.get('brustpresse-maschine')!)
    const now = (await db.sessions.get(s.id))!
    expect(now.skippedExerciseIds).toEqual(['beinstrecker'])
    expect(now.plannedExercises[0].sets).toBe(3)
    const replaced = now.plannedExercises[2]
    expect(replaced).toMatchObject({ exerciseId: 'brustpresse-maschine', substitutedFrom: 'bankdruecken-langhantel', repMin: 8, repMax: 12, supersetGroup: 'A' })
    const logged = await logSet(db, now, 'brustpresse-maschine', 1, { weightKg: 60, reps: 10 })
    expect(logged.substitutedFrom).toBe('bankdruecken-langhantel')
    expect((await db.templates.get('std-3'))!.exercises[2].exerciseId).toBe('bankdruecken-langhantel')
  })

  it('ersetzt nicht durch eine Übung, die schon im Workout ist', async () => {
    const s = await start()
    await replaceExercise(db, s.id, 'bankdruecken-langhantel', SEED_EXERCISE_BY_ID.get('beinstrecker')!)
    expect((await db.sessions.get(s.id))!.plannedExercises[2].exerciseId).toBe('bankdruecken-langhantel')
  })

  it('freies Workout startet leer, Übungen kommen dazu, doppelte nicht', async () => {
    const s = await startFreeSession(db, 'home')
    expect(s).toMatchObject({ isFreeWorkout: true, plannedExercises: [], location: 'home', blockNo: 1 })
    const ex = SEED_EXERCISE_BY_ID.get('klimmzuege-weste')!
    await addExercise(db, s.id, ex)
    await addExercise(db, s.id, ex)
    expect((await db.sessions.get(s.id))!.plannedExercises).toEqual([
      { exerciseId: 'klimmzuege-weste', name: 'Klimmzüge (Weste)', sets: 2, repMin: 5, repMax: 10 },
    ])
  })

  it('zusammengestelltes Workout speichert keine Vorlagen-ID', async () => {
    const s = await startSession(db, { ...STANDARD_TEMPLATES[0], id: 'generated', source: 'generated', name: 'Zusammengestellt' }, SEED_EXERCISE_BY_ID)
    expect(s.templateId).toBeUndefined()
    expect(s.templateName).toBe('Zusammengestellt')
  })

  it('auslassen und zurücknehmen', async () => {
    await skipToday(db, 'keine_lust', 'std-4', new Date(2026, 11, 10, 18))
    expect(await db.skipEvents.toArray()).toMatchObject([{ reason: 'keine_lust', plannedTemplateId: 'std-4' }])
    await unskipToday(db, new Date(2026, 11, 10, 20))
    expect(await db.skipEvents.count()).toBe(0)
  })

  it('beenden speichert die Endzeit', async () => {
    const s = await start()
    await finishSession(db, s.id, new Date('2026-12-09T07:35:00Z'))
    expect(await db.sessions.get(s.id)).toMatchObject({ status: 'completed', endedAt: '2026-12-09T07:35:00.000Z' })
    expect(await runningSession(db)).toBeUndefined()
  })

  it('abbrechen ohne Sätze löscht, mit Sätzen bleibt die Einheit als abgebrochen', async () => {
    const empty = await start()
    expect(await abortSession(db, empty.id)).toBe('deleted')
    expect(await db.sessions.count()).toBe(0)

    const s = await start()
    await logSet(db, s, 'kniebeuge-langhantel', 1, { weightKg: 100, reps: 6 })
    expect(await abortSession(db, s.id)).toBe('aborted')
    expect((await db.sessions.get(s.id))?.status).toBe('aborted')

    await deleteSession(db, s.id)
    expect(await db.setLogs.count()).toBe(0)
  })
})

describe('Training nachtragen', () => {
  it('legt ein beendetes Training am gewählten Tag an, Werte vom letzten Mal, ohne Einfluss auf die Progression', async () => {
    const { backfillSession } = await import('./sessions.ts')
    const { lastPerformance } = await import('../engine/progression.ts')
    const real = await startSession(db, STANDARD_TEMPLATES[2], SEED_EXERCISE_BY_ID, new Date('2026-12-01T07:00:00'))
    const first = real.plannedExercises[0].exerciseId
    await logSet(db, real, first, 1, { weightKg: 80, reps: 7 }, new Date('2026-12-01T07:05:00'))
    await finishSession(db, real.id, new Date('2026-12-01T07:40:00'))

    const when = new Date('2026-12-07T07:00:00')
    const s = await backfillSession(db, STANDARD_TEMPLATES[2], SEED_EXERCISE_BY_ID, when)
    expect(s).toMatchObject({ status: 'completed', backfilled: true, startedAt: when.toISOString(), templateId: 'std-3' })
    const logs = await db.setLogs.where('sessionId').equals(s.id).toArray()
    expect(logs).toHaveLength(STANDARD_TEMPLATES[2].exercises.reduce((n, te) => n + te.sets, 0))
    expect(logs.every((l) => l.estimated && l.loggedAt > s.startedAt && l.loggedAt <= s.endedAt!)).toBe(true)
    expect(logs.find((l) => l.exerciseId === first && l.setNumber === 1)).toMatchObject({ weightKg: 80, reps: 7 })
    // Vorausfüllung und Hinweise beziehen sich weiter auf das echte Training
    const all = await db.setLogs.toArray()
    expect(lastPerformance(all, first)[0].sessionId).toBe(real.id)
  })
})

describe('Warm-up', () => {
  const items = [
    { id: 'a', kind: 'puls' as const, name: 'Rudern', dose: '2 Min.', hint: '', seconds: 120 },
    { id: 'b', kind: 'mobil' as const, name: 'Armkreisen', dose: '10', hint: '', seconds: 60 },
  ]

  it('startet mit Warm-up, hakt ab, nimmt zurück und lässt es weg', async () => {
    const s = await startSession(db, STANDARD_TEMPLATES[2], SEED_EXERCISE_BY_ID, new Date('2026-12-09T07:00:00Z'), items)
    expect(s.warmup).toEqual({ items, done: [] })
    await toggleWarmupItem(db, s.id, 'a')
    await toggleWarmupItem(db, s.id, 'b')
    await toggleWarmupItem(db, s.id, 'b')
    const after = (await db.sessions.get(s.id))!
    expect(after.warmup!.done).toEqual(['a'])
    expect(warmupDoneMinutes(after)).toBe(2)
    await setWarmup(db, s.id, undefined)
    expect((await db.sessions.get(s.id))!.warmup).toBeUndefined()
  })

  it('ohne Warm-up bleibt das Training wie bisher, es lässt sich nachträglich dazunehmen', async () => {
    const s = await start()
    expect(s.warmup).toBeUndefined()
    await setWarmup(db, s.id, items)
    expect((await db.sessions.get(s.id))!.warmup!.items).toHaveLength(2)
  })
})
