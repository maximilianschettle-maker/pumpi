import type { Exercise } from '../types.ts'
import type { PumpiDB } from './schema.ts'

export type ExerciseInput = Omit<Exercise, 'id' | 'source'>

/** Übliche Dauer eines Satzes inklusive Pause, wenn nichts anderes angegeben ist. */
export function defaultMinutesPerSet(type: Exercise['type']): number {
  return type === 'compound' ? 2.5 : 1.5
}

/** Bringt die Eingabe in Form: Hauptmuskel nie zugleich Nebenmuskel, Bereich von ≤ bis. */
export function cleanExercise(input: ExerciseInput): ExerciseInput {
  const repMin = Math.max(1, Math.round(input.repMin))
  return {
    ...input,
    name: input.name.trim(),
    secondaryMuscles: input.secondaryMuscles.filter((m) => !input.primaryMuscles.includes(m)),
    repMin,
    repMax: Math.max(repMin, Math.round(input.repMax)),
    minutesPerSet: input.minutesPerSet > 0 ? input.minutesPerSet : defaultMinutesPerSet(input.type),
  }
}

/** Legt eine eigene Übung an oder ändert sie. Übungen aus dem Startbestand bleiben, wie sie sind. */
export async function saveExercise(db: PumpiDB, input: ExerciseInput, id?: string): Promise<Exercise | undefined> {
  const clean = cleanExercise(input)
  if (!clean.name || clean.primaryMuscles.length === 0 || clean.locations.length === 0) return undefined
  if (id) {
    const existing = await db.exercises.get(id)
    if (!existing || existing.source !== 'user') return undefined
    const next: Exercise = { ...clean, id, source: 'user' }
    await db.exercises.put(next)
    return next
  }
  const exercise: Exercise = { ...clean, id: `user-${crypto.randomUUID()}`, source: 'user' }
  await db.exercises.add(exercise)
  return exercise
}

/**
 * Markiert eine Übung als Favorit (Stammübung) oder nimmt die Markierung weg. Geht bei jeder Übung, auch aus dem
 * Startbestand: Updates ziehen nur fehlende Übungen nach und lassen die Markierung stehen.
 */
export async function setFavorite(db: PumpiDB, id: string, on: boolean): Promise<void> {
  await db.exercises.update(id, { isStaple: on })
}

/**
 * Löscht eine eigene Übung. Steckt sie noch in Vorlagen, bleibt sie: Rückgabe sind deren Namen.
 * Geloggte Sätze bleiben in der Historie erhalten.
 */
export async function deleteExercise(db: PumpiDB, id: string): Promise<{ deleted: boolean; usedIn: string[] }> {
  return db.transaction('rw', db.exercises, db.templates, async () => {
    const exercise = await db.exercises.get(id)
    if (!exercise || exercise.source !== 'user') return { deleted: false, usedIn: [] }
    const usedIn = (await db.templates.toArray()).filter((t) => t.exercises.some((te) => te.exerciseId === id)).map((t) => t.name)
    if (usedIn.length > 0) return { deleted: false, usedIn }
    await db.exercises.delete(id)
    return { deleted: true, usedIn: [] }
  })
}
