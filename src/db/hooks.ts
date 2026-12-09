import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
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
