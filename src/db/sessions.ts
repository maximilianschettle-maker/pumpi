import { countsForBlock, deloadActive, deloadAfterFinish, deloadExercises } from '../engine/block.ts'
import { learnDurationFactor } from '../engine/duration.ts'
import { sessionMinutes } from '../engine/sessionStats.ts'
import { blockProgress } from '../engine/suggest.ts'
import type { Exercise, Location, PlannedExercise, Session, SetLog, SkipReason, WorkoutTemplate } from '../types.ts'
import type { PumpiDB } from './schema.ts'

export async function runningSession(db: PumpiDB): Promise<Session | undefined> {
  return db.sessions.where('status').equals('running').first()
}

/** Startet ein Workout aus einer Vorlage. Läuft schon eins, wird das zurückgegeben. */
export async function startSession(
  db: PumpiDB,
  template: WorkoutTemplate,
  exerciseById: Map<string, Exercise>,
  now = new Date(),
): Promise<Session> {
  return db.transaction('rw', db.sessions, db.settings, async () => {
    const running = await runningSession(db)
    if (running) return running
    const settings = await db.settings.get('main')
    const isDeload = deloadActive(settings, now)
    const plannedExercises: PlannedExercise[] = []
    for (const te of isDeload ? deloadExercises(template.exercises, settings?.deloadMode ?? 'oneSet') : template.exercises) {
      const ex = exerciseById.get(te.exerciseId)
      if (ex) plannedExercises.push({ ...te, name: ex.name })
    }
    const session: Session = {
      id: crypto.randomUUID(),
      // ein zusammengestelltes Workout gibt es nicht als gespeicherte Vorlage
      templateId: template.source === 'generated' ? undefined : template.id,
      templateName: template.name,
      isFreeWorkout: false,
      blockNo: await currentBlockNo(db),
      isDeload,
      startedAt: now.toISOString(),
      location: template.location,
      status: 'running',
      plannedExercises,
    }
    await db.sessions.add(session)
    return session
  })
}

async function currentBlockNo(db: PumpiDB): Promise<number> {
  const completed = (await db.sessions.where('status').equals('completed').toArray()).filter(countsForBlock).length
  const settings = await db.settings.get('main')
  return blockProgress(completed, settings?.blockLengthSessions ?? 30).blockNo
}

/** Startet ein freies Workout ohne Vorlage. Übungen kommen im Training dazu. */
export async function startFreeSession(db: PumpiDB, location: Location, now = new Date()): Promise<Session> {
  return db.transaction('rw', db.sessions, db.settings, async () => {
    const running = await runningSession(db)
    if (running) return running
    const session: Session = {
      id: crypto.randomUUID(),
      isFreeWorkout: true,
      blockNo: await currentBlockNo(db),
      isDeload: deloadActive(await db.settings.get('main'), now),
      startedAt: now.toISOString(),
      location,
      status: 'running',
      plannedExercises: [],
    }
    await db.sessions.add(session)
    return session
  })
}

/** Hängt im laufenden Training eine Übung an. */
export function addExercise(db: PumpiDB, sessionId: string, exercise: Exercise): Promise<void> {
  return updatePlan(db, sessionId, (s) => {
    if (s.plannedExercises.some((p) => p.exerciseId === exercise.id)) return undefined
    return {
      plannedExercises: [
        ...s.plannedExercises,
        { exerciseId: exercise.id, name: exercise.name, sets: s.isDeload ? 1 : 2, repMin: exercise.repMin, repMax: exercise.repMax },
      ],
    }
  })
}

export function setLogId(sessionId: string, exerciseId: string, setNumber: number): string {
  return `${sessionId}:${exerciseId}:${setNumber}`
}

/** Speichert einen Satz. Derselbe Satz noch einmal überschreibt den alten Eintrag. */
export async function logSet(
  db: PumpiDB,
  session: Session,
  exerciseId: string,
  setNumber: number,
  values: { weightKg: number; reps: number },
  now = new Date(),
): Promise<SetLog> {
  const planned = session.plannedExercises.find((p) => p.exerciseId === exerciseId)
  const entry: SetLog = {
    id: setLogId(session.id, exerciseId, setNumber),
    sessionId: session.id,
    exerciseId,
    setNumber,
    weightKg: values.weightKg,
    reps: values.reps,
    loggedAt: now.toISOString(),
  }
  if (planned?.substitutedFrom) entry.substitutedFrom = planned.substitutedFrom
  if (session.isDeload) entry.isDeload = true
  await db.setLogs.put(entry)
  return entry
}

export async function unlogSet(db: PumpiDB, id: string): Promise<void> {
  await db.setLogs.delete(id)
}

export async function setRir(db: PumpiDB, id: string, rir: number | undefined): Promise<void> {
  await db.setLogs.update(id, { rir })
}

async function updatePlan(db: PumpiDB, sessionId: string, change: (s: Session) => Partial<Session> | undefined): Promise<void> {
  await db.transaction('rw', db.sessions, async () => {
    const session = await db.sessions.get(sessionId)
    if (!session) return
    const patch = change(session)
    if (patch) await db.sessions.update(sessionId, patch)
  })
}

export function skipExercise(db: PumpiDB, sessionId: string, exerciseId: string, skip: boolean): Promise<void> {
  return updatePlan(db, sessionId, (s) => {
    const set = new Set(s.skippedExerciseIds ?? [])
    if (skip) set.add(exerciseId)
    else set.delete(exerciseId)
    return { skippedExerciseIds: [...set] }
  })
}

export function addSet(db: PumpiDB, sessionId: string, exerciseId: string): Promise<void> {
  return updatePlan(db, sessionId, (s) => ({
    plannedExercises: s.plannedExercises.map((p) => (p.exerciseId === exerciseId ? { ...p, sets: p.sets + 1 } : p)),
  }))
}

/** Ersetzt eine geplante Übung spontan durch eine andere. Die ursprüngliche Übung wird vermerkt. */
export function replaceExercise(db: PumpiDB, sessionId: string, oldId: string, replacement: Exercise): Promise<void> {
  return updatePlan(db, sessionId, (s) => {
    if (s.plannedExercises.some((p) => p.exerciseId === replacement.id)) return undefined
    return {
      plannedExercises: s.plannedExercises.map((p) => {
        if (p.exerciseId !== oldId) return p
        const next: PlannedExercise = {
          exerciseId: replacement.id,
          name: replacement.name,
          sets: p.sets,
          repMin: replacement.repMin,
          repMax: replacement.repMax,
          substitutedFrom: p.substitutedFrom ?? oldId,
        }
        if (p.supersetGroup) next.supersetGroup = p.supersetGroup
        return next
      }),
      skippedExerciseIds: (s.skippedExerciseIds ?? []).filter((id) => id !== oldId),
    }
  })
}

export async function saveNotes(db: PumpiDB, sessionId: string, notes: string): Promise<void> {
  await db.sessions.update(sessionId, { notes: notes.trim() || undefined })
}

export async function finishSession(db: PumpiDB, sessionId: string, now = new Date()): Promise<void> {
  await db.transaction('rw', db.sessions, db.settings, async () => {
    await db.sessions.update(sessionId, { status: 'completed', endedAt: now.toISOString() })
    // Block voll: die Deload-Woche beginnt von selbst
    const settings = await db.settings.get('main')
    const session = await db.sessions.get(sessionId)
    if (!settings || !session || session.isDeload) return
    const done = (await db.sessions.where('status').equals('completed').toArray()).filter(countsForBlock).length
    const deload = deloadAfterFinish(done, settings, now)
    if (deload) await db.settings.update('main', deload)
  })
  await updateDurationFactor(db)
}

/** Startet eine Deload-Woche von Hand oder beendet die laufende. */
export async function setDeload(db: PumpiDB, on: boolean, now = new Date()): Promise<void> {
  const until = new Date(now)
  until.setDate(until.getDate() + 7)
  await db.settings.update('main', { deloadUntil: on ? until.toISOString() : undefined })
}

/** Lernt aus den letzten beendeten Trainings, wie die Zeitschätzung zur echten Dauer passt. */
export async function updateDurationFactor(db: PumpiDB): Promise<void> {
  const settings = await db.settings.get('main')
  if (!settings) return
  const recent = (await db.sessions.where('status').equals('completed').toArray())
    .sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1))
    .slice(0, 10)
  const exercises = new Map((await db.exercises.toArray()).map((e) => [e.id, e]))
  const samples = []
  for (const s of recent) {
    const logs = await db.setLogs.where('sessionId').equals(s.id).toArray()
    const estimatedMinutes = logs.reduce((sum, l) => sum + (exercises.get(l.exerciseId)?.minutesPerSet ?? 0), 0)
    samples.push({ actualMinutes: sessionMinutes(s), estimatedMinutes })
  }
  const factor = learnDurationFactor(samples, settings.durationFactor)
  if (factor !== settings.durationFactor) await db.settings.update('main', { durationFactor: factor })
}

/** Heute auslassen, mit Grund. */
export async function skipToday(db: PumpiDB, reason: SkipReason, plannedTemplateId?: string, now = new Date()): Promise<void> {
  await db.skipEvents.add({ id: crypto.randomUUID(), date: now.toISOString(), reason, plannedTemplateId })
}

/** Nimmt das Auslassen von heute zurück. */
export async function unskipToday(db: PumpiDB, now = new Date()): Promise<void> {
  const start = new Date(now)
  start.setHours(0, 0, 0, 0)
  const end = new Date(start)
  end.setDate(end.getDate() + 1)
  // nur heute: abgesagte Termine der nächsten Tage bleiben abgesagt
  await db.skipEvents.where('date').between(start.toISOString(), end.toISOString(), true, false).delete()
}

/**
 * Bricht ein Workout ab. Ohne geloggte Sätze verschwindet es ganz, sonst bleibt es als
 * abgebrochen stehen und die Sätze zählen weiter.
 */
export async function abortSession(db: PumpiDB, sessionId: string, now = new Date()): Promise<'deleted' | 'aborted'> {
  return db.transaction('rw', db.sessions, db.setLogs, async () => {
    const count = await db.setLogs.where('sessionId').equals(sessionId).count()
    if (count === 0) {
      await db.sessions.delete(sessionId)
      return 'deleted'
    }
    await db.sessions.update(sessionId, { status: 'aborted', endedAt: now.toISOString() })
    return 'aborted'
  })
}

export async function deleteSession(db: PumpiDB, sessionId: string): Promise<void> {
  await db.transaction('rw', db.sessions, db.setLogs, async () => {
    await db.setLogs.where('sessionId').equals(sessionId).delete()
    await db.sessions.delete(sessionId)
  })
}
