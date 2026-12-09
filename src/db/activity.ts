import { activityLogs } from '../engine/activity.ts'
import { MODULE_BY_ID } from '../sports/index.ts'
import type { Session, SportId } from '../types.ts'
import type { PumpiDB } from './schema.ts'

/** Trägt eine Einheit ein (Pole Dance, Tanzen): Dauer und Anstrengung, die Muskel-Belastung wird geschätzt. */
export async function logActivity(db: PumpiDB, sport: SportId, input: { start: Date; minutes: number; effort: number; slotId?: string }): Promise<Session | undefined> {
  const module = MODULE_BY_ID.get(sport)
  if (!module?.activity || !(input.minutes > 0)) return undefined
  const { exerciseId, setsPerHour } = module.activity
  const effort = Math.min(5, Math.max(1, Math.round(input.effort)))
  return db.transaction('rw', db.sessions, db.setLogs, db.exercises, async () => {
    for (const ex of module.exercises) if (!(await db.exercises.get(ex.id))) await db.exercises.add(ex)
    const session: Session = {
      id: crypto.randomUUID(),
      templateName: module.name,
      isFreeWorkout: false,
      blockNo: 0,
      isDeload: false,
      startedAt: input.start.toISOString(),
      endedAt: new Date(input.start.getTime() + input.minutes * 60_000).toISOString(),
      location: 'home',
      status: 'completed',
      plannedExercises: [],
      sport,
      activity: { minutes: Math.round(input.minutes), effort },
    }
    if (input.slotId) session.slotId = input.slotId
    await db.sessions.add(session)
    await db.setLogs.bulkAdd(activityLogs(session.id, exerciseId, input.start, input.minutes, effort, setsPerHour))
    return session
  })
}
