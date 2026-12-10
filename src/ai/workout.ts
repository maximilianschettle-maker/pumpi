import type { Blocked } from '../engine/recovery.ts'
import type { VolumeCount } from '../engine/volume.ts'
import { MUSCLE_SHORT } from '../seed/exercises.ts'
import type { Exercise, Location, TemplateExercise, VolumeTarget } from '../types.ts'
import type { PoolExercise, WorkoutAnswer, WorkoutRequest } from './contract.ts'

export const MAX_SETS = 4
export const MAX_AI_EXERCISES = 14

/** Was Claude über eine Übung wissen muss. Muskeln mit ihren deutschen Namen, damit Wunsch und Pool dieselbe Sprache sprechen. */
export function poolFor(exercises: Exercise[]): PoolExercise[] {
  return exercises.map((e) => ({
    id: e.id,
    name: e.name,
    primary: e.primaryMuscles.map((m) => MUSCLE_SHORT[m]),
    secondary: e.secondaryMuscles.map((m) => MUSCLE_SHORT[m]),
    locations: e.locations,
    type: e.type,
    staple: e.isStaple,
    repMin: e.repMin,
    repMax: e.repMax,
    minutesPerSet: e.minutesPerSet,
  }))
}

export function workoutRequest(text: string, selectable: Exercise[], targets: VolumeTarget[], volume: VolumeCount, blocked: Pick<Blocked, 'muscle'>[]): WorkoutRequest {
  return {
    text: text.trim(),
    pool: poolFor(selectable),
    status: {
      volume: targets.map((t) => ({ label: t.label, sets: Math.round((volume.groups[t.id] ?? 0) * 10) / 10, target: t.targetMin })),
      blocked: [...new Set(blocked.map((b) => MUSCLE_SHORT[b.muscle]))],
    },
  }
}

export interface CheckedWorkout {
  name: string
  location: Location
  exercises: TemplateExercise[]
  note: string
  /** was aus der Antwort gestrichen oder korrigiert wurde, in Klartext */
  dropped: string[]
}

const whole = (n: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(n)))

/**
 * Prüft die Antwort gegen den eigenen Übungsbestand, bevor irgendetwas davon in die App kommt:
 * unbekannte, doppelte und am gewählten Ort nicht mögliche Übungen fliegen raus, Sätze und
 * Wiederholungen werden auf sinnvolle Werte begrenzt.
 */
export function checkWorkout(answer: WorkoutAnswer, selectable: Exercise[]): CheckedWorkout {
  const byId = new Map(selectable.map((e) => [e.id, e]))
  const dropped: string[] = []
  const exercises: TemplateExercise[] = []
  let unknown = 0
  for (const item of answer.exercises) {
    const ex = byId.get(item.exerciseId)
    if (!ex) {
      unknown++
      continue
    }
    if (exercises.some((e) => e.exerciseId === ex.id)) continue
    if (!ex.locations.includes(answer.location)) {
      dropped.push(`${ex.name} geht am gewählten Ort nicht`)
      continue
    }
    if (exercises.length >= MAX_AI_EXERCISES) {
      dropped.push(`${ex.name} (zu viele Übungen)`)
      continue
    }
    const valid = Number.isFinite(item.repMin) && Number.isFinite(item.repMax) && item.repMin >= 1 && item.repMax >= item.repMin && item.repMax <= 60
    exercises.push({
      exerciseId: ex.id,
      sets: Number.isFinite(item.sets) ? whole(item.sets, 1, MAX_SETS) : 2,
      repMin: valid ? Math.round(item.repMin) : ex.repMin,
      repMax: valid ? Math.round(item.repMax) : ex.repMax,
    })
  }
  if (unknown > 0) dropped.push(unknown === 1 ? 'eine Übung, die es in deinem Bestand nicht gibt' : `${unknown} Übungen, die es in deinem Bestand nicht gibt`)
  return { name: answer.name.trim().slice(0, 40), location: answer.location, exercises, note: answer.note.trim(), dropped }
}
