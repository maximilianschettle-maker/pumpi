import type { SetLog } from '../types.ts'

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
