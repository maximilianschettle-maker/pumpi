import type { Session, SetLog, SportId } from '../types.ts'

/** Ziel einer Einheiten-Sportart, solange im Profil nichts anderes steht. */
export const DEFAULT_SESSIONS_PER_WEEK = 1

/** Eingetragene Einheiten einer Sportart im Zeitraum. */
export function activityCount(sessions: Pick<Session, 'sport' | 'activity' | 'startedAt' | 'status'>[], sport: SportId, from: Date, to: Date): number {
  const a = from.toISOString()
  const b = to.toISOString()
  return sessions.filter((s) => s.sport === sport && !!s.activity && s.status === 'completed' && s.startedAt >= a && s.startedAt <= b).length
}

export const EFFORT_LABEL = ['', 'locker', 'leicht', 'mittel', 'hart', 'sehr hart']

/**
 * Satz-Äquivalente einer Einheit: `setsPerHour` gilt für eine Stunde bei mittlerer Anstrengung (3 von 5).
 * Mindestens ein Satz, damit jede Einheit in Erholung und Heatmap auftaucht.
 */
export function activitySets(setsPerHour: number, minutes: number, effort: number): number {
  return Math.max(1, Math.round(setsPerHour * (minutes / 60) * (effort / 3)))
}

/**
 * Die Belastung einer Einheit als geschätzte Sätze der Belastungs-Übung des Moduls, gleichmäßig über
 * die Dauer verteilt. So rechnen Volumen, Erholung, Heatmap und Planer sie ohne Sonderfall mit.
 */
export function activityLogs(sessionId: string, exerciseId: string, start: Date, minutes: number, effort: number, setsPerHour: number): SetLog[] {
  const count = activitySets(setsPerHour, minutes, effort)
  return Array.from({ length: count }, (_, i) => ({
    id: `${sessionId}:${exerciseId}:${i + 1}`,
    sessionId,
    exerciseId,
    setNumber: i + 1,
    weightKg: 0,
    reps: 0,
    loggedAt: new Date(start.getTime() + ((i + 1) / count) * minutes * 60_000).toISOString(),
    estimated: true,
  }))
}
