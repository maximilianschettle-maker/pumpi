import { countsForBlock, deloadActive, deloadAfterFinish, deloadExercises } from '../engine/block.ts'
import { lastPerformance } from '../engine/progression.ts'
import { estimateMinutes, learnDurationFactor } from '../engine/duration.ts'
import { flexHeld, isFlexSession } from '../engine/flex.ts'
import { sessionMinutes } from '../engine/sessionStats.ts'
import { blockProgress } from '../engine/suggest.ts'
import { warmupSeconds } from '../engine/warmup.ts'
import type { Assist, Exercise, Location, PlannedExercise, Session, SetLog, SkipReason, WarmupItem, WorkoutTemplate } from '../types.ts'
import type { PumpiDB } from './schema.ts'

export async function runningSession(db: PumpiDB): Promise<Session | undefined> {
  return db.sessions.where('status').equals('running').first()
}

/** Startet ein Workout aus einer Vorlage, auf Wunsch mit Warm-up davor. Läuft schon eins, wird das zurückgegeben. */
export async function startSession(
  db: PumpiDB,
  template: WorkoutTemplate,
  exerciseById: Map<string, Exercise>,
  now = new Date(),
  warmup?: WarmupItem[],
): Promise<Session> {
  return db.transaction('rw', db.sessions, db.settings, async () => {
    const running = await runningSession(db)
    if (running) return running
    const settings = await db.settings.get('main')
    // Flexibility-Workouts gehören zum Stretching: kein Deload, kein Block, und sie gelten nirgends als Krafttraining
    const flex = template.sport === 'stretching'
    const isDeload = !flex && deloadActive(settings, now)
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
      blockNo: flex ? 0 : await currentBlockNo(db),
      isDeload,
      startedAt: now.toISOString(),
      location: template.location,
      status: 'running',
      plannedExercises,
    }
    // `activity` hält die Einheit von Anfang an aus Block, Wochenplan und Trainingsquote heraus; die Minuten kommen beim Beenden
    if (flex) Object.assign(session, { sport: 'stretching', activity: { minutes: 0 } })
    if (warmup?.length) session.warmup = { items: warmup, done: [] }
    await db.sessions.add(session)
    return session
  })
}

async function currentBlockNo(db: PumpiDB): Promise<number> {
  const completed = (await db.sessions.where('status').equals('completed').toArray()).filter(countsForBlock).length
  const settings = await db.settings.get('main')
  return blockProgress(completed, settings?.blockLengthSessions ?? 30).blockNo
}

/**
 * Trägt ein vergessenes Training nach: beendet, zum angegebenen Zeitpunkt, mit allen Sätzen der Vorlage.
 * Gewicht und Wiederholungen kommen vom letzten Mal und gelten als geschätzt: Sie zählen für Volumen,
 * Erholung und Block, aber nicht für die Progression und nicht für die gelernte Trainingsdauer.
 */
export async function backfillSession(db: PumpiDB, template: WorkoutTemplate, exerciseById: Map<string, Exercise>, start: Date): Promise<Session> {
  return db.transaction('rw', db.sessions, db.setLogs, db.settings, async () => {
    const settings = await db.settings.get('main')
    const planned = template.exercises.filter((te) => exerciseById.has(te.exerciseId))
    const minutes = Math.max(5, estimateMinutes(template, exerciseById, settings?.durationFactor ?? 1))
    const session: Session = {
      id: crypto.randomUUID(),
      templateId: template.source === 'generated' ? undefined : template.id,
      templateName: template.name,
      isFreeWorkout: false,
      blockNo: await currentBlockNo(db),
      isDeload: false,
      startedAt: start.toISOString(),
      endedAt: new Date(start.getTime() + minutes * 60_000).toISOString(),
      location: template.location,
      status: 'completed',
      plannedExercises: planned.map((te) => ({ ...te, name: exerciseById.get(te.exerciseId)!.name })),
      backfilled: true,
    }
    const earlier = (await db.setLogs.where('exerciseId').anyOf(planned.map((te) => te.exerciseId)).toArray()).filter((l) => l.loggedAt < session.startedAt)
    const total = planned.reduce((sum, te) => sum + te.sets, 0)
    const logs: SetLog[] = []
    for (const te of planned) {
      const last = lastPerformance(earlier, te.exerciseId)
      for (let set = 1; set <= te.sets; set++) {
        const same = last.find((l) => l.setNumber === set) ?? last[last.length - 1]
        logs.push({
          id: setLogId(session.id, te.exerciseId, set),
          sessionId: session.id,
          exerciseId: te.exerciseId,
          setNumber: set,
          weightKg: same?.weightKg ?? 0,
          reps: same?.reps ?? te.repMin,
          // gleichmäßig über die Dauer verteilt, damit die Erholung mit der richtigen Uhrzeit rechnet
          loggedAt: new Date(start.getTime() + ((logs.length + 1) / total) * minutes * 60_000).toISOString(),
          estimated: true,
        })
      }
    }
    await db.sessions.add(session)
    await db.setLogs.bulkAdd(logs)
    // ein nachgetragenes Training kann den Block voll machen
    const done = (await db.sessions.where('status').equals('completed').toArray()).filter(countsForBlock).length
    const deload = settings && deloadAfterFinish(done, settings, new Date())
    if (deload) await db.settings.update('main', deload)
    return session
  })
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

/** Legt das Warm-up eines laufenden Trainings fest oder nimmt es wieder heraus (`undefined`). */
export function setWarmup(db: PumpiDB, sessionId: string, items: WarmupItem[] | undefined): Promise<void> {
  return updatePlan(db, sessionId, () => ({ warmup: items?.length ? { items, done: [] } : undefined }))
}

/** Hakt einen Schritt im Warm-up ab oder nimmt den Haken zurück. */
export function toggleWarmupItem(db: PumpiDB, sessionId: string, itemId: string): Promise<void> {
  return updatePlan(db, sessionId, (s) => {
    if (!s.warmup) return undefined
    const done = s.warmup.done.includes(itemId) ? s.warmup.done.filter((id) => id !== itemId) : [...s.warmup.done, itemId]
    return { warmup: { ...s.warmup, done } }
  })
}

/** Minuten, die das abgehakte Warm-up gedauert hat (geschätzt). */
export function warmupDoneMinutes(session: Pick<Session, 'warmup'>): number {
  if (!session.warmup) return 0
  return Math.round(warmupSeconds(session.warmup.items.filter((i) => session.warmup!.done.includes(i.id))) / 60)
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
  values: { weightKg: number; reps: number; assist?: Assist },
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
  if (values.assist) entry.assist = values.assist
  if (planned?.substitutedFrom) entry.substitutedFrom = planned.substitutedFrom
  if (session.isDeload) entry.isDeload = true
  await db.setLogs.put(entry)
  return entry
}

export async function unlogSet(db: PumpiDB, id: string): Promise<void> {
  await db.setLogs.delete(id)
}

/** Band-Hilfe für alle heutigen Sätze einer Übung; `undefined` heißt ohne Hilfe. */
export async function setAssist(db: PumpiDB, sessionId: string, exerciseId: string, assist: Assist | undefined): Promise<void> {
  await db.setLogs.where('sessionId').equals(sessionId).filter((l) => l.exerciseId === exerciseId).modify((l) => {
    if (assist) l.assist = assist
    else delete l.assist
  })
}

export async function setRir(db: PumpiDB, id: string, rir: number | undefined): Promise<void> {
  await db.setLogs.update(id, { rir })
}

/** Flexibility-Übungen: gefühlte Intensität eines Satzes (1 leicht, 2 mittel, 3 stark); `undefined` nimmt sie zurück. */
export async function setFeel(db: PumpiDB, id: string, feel: 1 | 2 | 3 | undefined): Promise<void> {
  await db.setLogs.update(id, { feel })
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

/** Merkt für diese Einheit, ob eine Flexibility-Übung in der leichteren Variante gemacht wird. */
export function setFlexEasier(db: PumpiDB, sessionId: string, exerciseId: string, easier: boolean): Promise<void> {
  return updatePlan(db, sessionId, (s) => {
    const set = new Set(s.flexEasier ?? [])
    if (easier) set.add(exerciseId)
    else set.delete(exerciseId)
    return { flexEasier: [...set] }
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
  if (await finishFlex(db, sessionId, now)) return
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

/** Hält beim Ende eines Flexibility-Workouts (auch beim Abbruch) Dauer und geübte Zeit fest. Liefert false, wenn es keins ist. */
async function closeFlex(db: PumpiDB, sessionId: string, status: 'completed' | 'aborted', now: Date): Promise<boolean> {
  return db.transaction('rw', db.sessions, db.setLogs, db.exercises, async () => {
    const session = await db.sessions.get(sessionId)
    if (!session || !isFlexSession(session)) return false
    const endedAt = now.toISOString()
    const logs = await db.setLogs.where('sessionId').equals(sessionId).toArray()
    const exercises = new Map((await db.exercises.toArray()).map((e) => [e.id, e]))
    await db.sessions.update(sessionId, {
      status,
      endedAt,
      activity: { ...session.activity, minutes: Math.max(1, sessionMinutes({ startedAt: session.startedAt, endedAt })) },
      stretch: flexHeld(logs, exercises),
    })
    return true
  })
}

function finishFlex(db: PumpiDB, sessionId: string, now: Date): Promise<boolean> {
  return closeFlex(db, sessionId, 'completed', now)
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
    if (s.backfilled || s.activity) continue
    const logs = await db.setLogs.where('sessionId').equals(s.id).toArray()
    const estimatedMinutes = logs.reduce((sum, l) => sum + (exercises.get(l.exerciseId)?.minutesPerSet ?? 0), 0)
    // das Warm-up gehört nicht zu den Sätzen: seine Zeit bleibt aus dem Vergleich heraus
    samples.push({ actualMinutes: sessionMinutes(s) - warmupDoneMinutes(s), estimatedMinutes })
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
  }).then(async (result) => {
    if (result === 'aborted') await closeFlex(db, sessionId, 'aborted', now)
    return result
  })
}

export async function deleteSession(db: PumpiDB, sessionId: string): Promise<void> {
  await db.transaction('rw', db.sessions, db.setLogs, async () => {
    await db.setLogs.where('sessionId').equals(sessionId).delete()
    await db.sessions.delete(sessionId)
  })
}
