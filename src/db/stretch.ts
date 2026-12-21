import type { StretchRoutine } from '../engine/stretch.ts'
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

export const CUSTOM_PREFIX = 'eigen-'

/** Legt eine eigene Routine an oder ersetzt die mit derselben ID. */
export async function saveStretchRoutine(db: PumpiDB, input: { id?: string; name: string; positions: string[] }): Promise<StretchRoutine> {
  const routine: StretchRoutine = {
    id: input.id ?? CUSTOM_PREFIX + crypto.randomUUID(),
    name: input.name.trim() || 'Eigene Routine',
    summary: 'Selbst zusammengestellt.',
    positions: input.positions,
  }
  const list = (await db.settings.get('main'))?.stretchRoutines ?? []
  const next = list.some((r) => r.id === routine.id) ? list.map((r) => (r.id === routine.id ? routine : r)) : [...list, routine]
  await db.settings.update('main', { stretchRoutines: next })
  return routine
}

export async function deleteStretchRoutine(db: PumpiDB, id: string): Promise<void> {
  const list = (await db.settings.get('main'))?.stretchRoutines ?? []
  await db.settings.update('main', { stretchRoutines: list.filter((r) => r.id !== id) })
}
