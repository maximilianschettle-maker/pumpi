import type { Session, SportId } from '../types.ts'

/** Ziel einer Einheiten-Sportart, solange im Profil nichts anderes steht. */
export const DEFAULT_SESSIONS_PER_WEEK = 1

/** Eingetragene Einheiten einer Sportart im Zeitraum. */
export function activityCount(sessions: Pick<Session, 'sport' | 'activity' | 'startedAt' | 'status'>[], sport: SportId, from: Date, to: Date): number {
  const a = from.toISOString()
  const b = to.toISOString()
  return sessions.filter((s) => s.sport === sport && !!s.activity && s.status === 'completed' && s.startedAt >= a && s.startedAt <= b).length
}

export const EFFORT_LABEL = ['', 'locker', 'leicht', 'mittel', 'hart', 'sehr hart']
