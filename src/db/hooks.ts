import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState } from 'react'
import type { Exercise } from '../types.ts'
import { db } from './schema.ts'

/** Alle Übungen als Map. `undefined`, solange die Datenbank noch lädt. */
export function useExerciseMap(): Map<string, Exercise> | undefined {
  const list = useLiveQuery(() => db.exercises.toArray(), [])
  return useMemo(() => (list ? new Map(list.map((e) => [e.id, e])) : undefined), [list])
}

export function useTemplates() {
  return useLiveQuery(() => db.templates.toArray(), [])
}

export function useTargets() {
  return useLiveQuery(() => db.targets.orderBy('id').toArray().then((t) => t.sort((a, b) => a.order - b.order)), [])
}

export function useSettings() {
  return useLiveQuery(() => db.settings.get('main'), [])
}

/**
 * Alles, was die Empfehlungs-Logik aus der Datenbank braucht: Logs der letzten 14 Tage,
 * beendete Trainings und Auslass-Einträge. `undefined`, solange noch geladen wird.
 */
export function useHistory(now: Date) {
  const day = now.toDateString()
  return useLiveQuery(async () => {
    const since = new Date(now)
    since.setDate(since.getDate() - 14)
    const [logs, sessions, skips, running] = await Promise.all([
      db.setLogs.where('loggedAt').above(since.toISOString()).toArray(),
      db.sessions.where('status').anyOf('completed', 'aborted').toArray(),
      db.skipEvents.where('date').above(since.toISOString()).toArray(),
      db.sessions.where('status').equals('running').first(),
    ])
    // Sätze des laufenden Trainings zählen erst, wenn es beendet ist
    return { logs: running ? logs.filter((l) => l.sessionId !== running.id) : logs, sessions, skips, running }
  }, [day])
}

/** Aktuelle Zeit, jede Minute aufgefrischt. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const i = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(i)
  }, [])
  return now
}
