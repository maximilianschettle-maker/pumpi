import { z } from 'zod'
import type { Exercise, MuscleId } from '../types.ts'
import { MUSCLE_IDS } from '../types.ts'
import raw from './exercises.seed.json'

const muscle = z.enum(MUSCLE_IDS)

/** Schema eines Eintrags in exercises.seed.json. `isCore` heißt dort Stammübung. */
const seedExercise = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  primaryMuscles: z.array(muscle).min(1),
  secondaryMuscles: z.array(muscle),
  locations: z.array(z.enum(['gym', 'home'])).min(1),
  equipment: z.enum(['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'vest', 'band']),
  type: z.enum(['compound', 'isolation']),
  repMin: z.number().positive(),
  repMax: z.number().positive(),
  minutesPerSet: z.number().positive(),
  isCore: z.boolean(),
  unit: z.enum(['reps', 'seconds']),
})

const seedFile = z.object({
  muscles: z.record(muscle, z.string()),
  exercises: z.array(seedExercise),
})

const parsed = seedFile.parse(raw)

export const MUSCLE_LABELS = parsed.muscles as Record<MuscleId, string>

/** Kurze Namen für enge Stellen (Chips, Balken) */
export const MUSCLE_SHORT: Record<MuscleId, string> = {
  brust: 'Brust',
  ruecken_lat: 'Lat',
  ruecken_oben: 'Oberer Rücken',
  schulter_vorne: 'Schulter vorne',
  schulter_seite: 'Schulter seitlich',
  schulter_hinten: 'Schulter hinten',
  bizeps: 'Bizeps',
  trizeps: 'Trizeps',
  unterarme: 'Unterarme',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  glutes: 'Glutes',
  adduktoren: 'Adduktoren',
  waden: 'Waden',
  unterer_ruecken: 'Unterer Rücken',
  core: 'Core',
  hueftbeuger: 'Hüftbeuger',
}

export const SEED_EXERCISES: Exercise[] = parsed.exercises.map(({ isCore, ...rest }) => ({
  ...rest,
  isStaple: isCore,
  source: 'seed',
}))

export const SEED_EXERCISE_BY_ID = new Map(SEED_EXERCISES.map((e) => [e.id, e]))
