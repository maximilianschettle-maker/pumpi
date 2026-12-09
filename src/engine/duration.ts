import type { Exercise, WorkoutTemplate } from '../types.ts'

/**
 * Geschätzte Dauer in Minuten: Sätze × Minuten pro Satz (inklusive Pause) aus der Übungsdatenbank.
 * `factor` korrigiert die Schätzung anhand echter Trainingsdauern (Settings.durationFactor).
 */
export function estimateMinutes(
  template: Pick<WorkoutTemplate, 'exercises'>,
  exerciseById: Map<string, Exercise>,
  factor = 1,
): number {
  let minutes = 0
  for (const te of template.exercises) {
    const ex = exerciseById.get(te.exerciseId)
    if (ex) minutes += te.sets * ex.minutesPerSet
  }
  return Math.round(minutes * factor)
}
