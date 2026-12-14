import type { Exercise, Location, MuscleId, TemplateExercise, WorkoutTemplate } from '../types.ts'
import { exerciseActive, profileOf } from '../sports/profile.ts'
import { withGear } from './gear.ts'
import { blockedMuscles } from './recovery.ts'
import { W, isLegTarget, type PlanState } from './score.ts'
import { deficit, groupWeight } from './volume.ts'

export const GENERATED_ID = 'generated'
const SETS = 2
const MAX_EXERCISES = 8

// Reihenfolge im Workout: große Muskeln vor kleinen
export const MUSCLE_ORDER: MuscleId[] = [
  'quads',
  'hamstrings',
  'glutes',
  'ruecken_lat',
  'ruecken_oben',
  'brust',
  'schulter_vorne',
  'schulter_seite',
  'schulter_hinten',
  'bizeps',
  'trizeps',
  'waden',
  'unterer_ruecken',
  'adduktoren',
  'unterarme',
  'core',
]

/**
 * Stellt ein Workout aus dem Übungspool zusammen: nimmt immer die Übung, die pro Minute am meisten
 * offenes Defizit deckt (Stammübungen leicht bevorzugt), bis die Zeit voll ist oder nichts mehr fehlt.
 * Liefert `null`, wenn nichts Sinnvolles zusammenkommt.
 */
export function generateWorkout(
  state: PlanState,
  ctx: { at: Date; location: Location; maxMinutes: number; legsHomeAllowed: boolean },
): WorkoutTemplate | null {
  const factor = state.settings.durationFactor
  const open: Record<string, number> = {}
  for (const t of state.targets) open[t.id] = deficit(state.volume.groups[t.id] ?? 0, t)

  const profile = profileOf(state.settings)
  const pool = withGear([...state.exercises.values()], state.settings.homeGear).filter(
    (ex) => exerciseActive(ex, profile) && ex.locations.includes(ctx.location) && blockedMuscles(ex, state.loads, state.settings, ctx.at, state.blocks).length === 0,
  )
  const picked: Exercise[] = []
  let minutes = 0

  const value = (ex: Exercise): number => {
    let v = 0
    for (const t of state.targets) {
      const sets = Math.min(open[t.id], SETS * groupWeight(ex, t.muscles))
      if (sets <= 0) continue
      let f = 1 + open[t.id] / Math.max(1, t.targetMin)
      if (isLegTarget(t)) f *= ctx.location === 'gym' ? W.legsAtGym : ctx.legsHomeAllowed ? W.legsAtHome : 0
      v += sets * f
    }
    return ex.isStaple ? v * 1.2 : v
  }

  while (picked.length < MAX_EXERCISES) {
    let best: Exercise | undefined
    let bestRate = 0
    let bestValue = 0
    for (const ex of pool) {
      if (picked.includes(ex)) continue
      const cost = SETS * ex.minutesPerSet * factor
      if (minutes + cost > ctx.maxMinutes) continue
      const v = value(ex)
      const rate = v / cost
      if (rate > bestRate) {
        best = ex
        bestRate = rate
        bestValue = v
      }
    }
    // weniger als ein halber gewichteter Satz Nutzen: aufhören
    if (!best || bestValue < 1) break
    picked.push(best)
    minutes += SETS * best.minutesPerSet * factor
    for (const t of state.targets) open[t.id] = Math.max(0, open[t.id] - SETS * groupWeight(best, t.muscles))
  }

  if (picked.length < 2) return null

  const order = (ex: Exercise) => (ex.type === 'compound' ? 0 : 100) + MUSCLE_ORDER.indexOf(ex.primaryMuscles[0])
  const exercises: TemplateExercise[] = picked
    .sort((a, b) => order(a) - order(b))
    .map((ex) => ({ exerciseId: ex.id, sets: SETS, repMin: ex.repMin, repMax: ex.repMax }))

  return {
    id: GENERATED_ID,
    name: 'Zusammengestellt',
    location: ctx.location,
    isStandard: false,
    preference: 'neutral',
    source: 'generated',
    exercises,
  }
}
