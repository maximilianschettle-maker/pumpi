import type { Session } from '../types.ts'
import type { PumpiDB } from './schema.ts'

/** Speichert eine Dehn-Runde. `held`: gehaltene Sekunden je Position (beide Seiten zusammen). */
export async function logStretch(
  db: PumpiDB,
  input: { name: string; start: Date; end: Date; held: { positionId: string; seconds: number }[] },
): Promise<Session | undefined> {
  const held = input.held.filter((h) => h.seconds > 0)
  const seconds = held.reduce((sum, h) => sum + h.seconds, 0)
  if (seconds <= 0) return undefined
  const session: Session = {
    id: crypto.randomUUID(),
    templateName: input.name,
    isFreeWorkout: false,
    blockNo: 0,
    isDeload: false,
    startedAt: input.start.toISOString(),
    endedAt: input.end.toISOString(),
    location: 'home',
    status: 'completed',
    plannedExercises: [],
    sport: 'stretching',
    activity: { minutes: Math.max(1, Math.round(seconds / 60)) },
    stretch: held,
  }
  await db.sessions.add(session)
  return session
}
