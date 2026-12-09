import type { Exercise, PlannedExercise, Session, SetLog, WorkoutTemplate } from '../types.ts'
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
  return db.transaction('rw', db.sessions, async () => {
    const running = await runningSession(db)
    if (running) return running
    const plannedExercises: PlannedExercise[] = []
    for (const te of template.exercises) {
      const ex = exerciseById.get(te.exerciseId)
      if (ex) plannedExercises.push({ ...te, name: ex.name })
    }
    const session: Session = {
      id: crypto.randomUUID(),
      templateId: template.id,
      templateName: template.name,
      isFreeWorkout: false,
      blockNo: 1,
      isDeload: false,
      startedAt: now.toISOString(),
      location: template.location,
      status: 'running',
      plannedExercises,
    }
    await db.sessions.add(session)
    return session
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
  await db.sessions.update(sessionId, { status: 'completed', endedAt: now.toISOString() })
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
