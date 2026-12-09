import type { Session } from '../types.ts'

/** Dauer in Minuten, bei laufender Einheit bis `now`. */
export function sessionMinutes(session: Pick<Session, 'startedAt' | 'endedAt'>, now = new Date()): number {
  const end = session.endedAt ? new Date(session.endedAt) : now
  return Math.max(0, Math.round((end.getTime() - new Date(session.startedAt).getTime()) / 60000))
}

export const BACKUP_EVERY_SESSIONS = 10

/** Backup fällig, wenn seit dem letzten Backup 10 Einheiten dazugekommen sind. */
export function backupDue(sessions: Pick<Session, 'startedAt' | 'status'>[], lastBackupAt?: string): boolean {
  const since = sessions.filter((s) => s.status !== 'running' && (!lastBackupAt || s.startedAt > lastBackupAt))
  return since.length >= BACKUP_EVERY_SESSIONS
}
