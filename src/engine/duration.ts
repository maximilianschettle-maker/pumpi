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

export interface Fitted {
  template: WorkoutTemplate
  /** Namen der gestrichenen Übungen */
  trimmed: string[]
}

/**
 * Kürzt eine Vorlage, bis sie in die Zeit passt. Zuerst fallen Zusatzübungen weg, Stammübungen
 * bleiben am längsten: erst Isolation ohne Stamm-Status, dann Stamm-Isolation, dann Grundübungen
 * ohne Stamm-Status, zuletzt Stamm-Grundübungen. Bleiben weniger als zwei Übungen, passt sie nicht.
 */
export function fitToMinutes(
  template: WorkoutTemplate,
  exerciseById: Map<string, Exercise>,
  maxMinutes: number,
  factor = 1,
): Fitted | null {
  const rank = (ex: Exercise | undefined): number => {
    if (!ex) return 0
    if (ex.type === 'isolation') return ex.isStaple ? 1 : 0
    return ex.isStaple ? 3 : 2
  }
  let exercises = [...template.exercises]
  const trimmed: string[] = []
  while (estimateMinutes({ exercises }, exerciseById, factor) > maxMinutes) {
    if (exercises.length <= 2) return null
    let drop = 0
    let lowest = Infinity
    exercises.forEach((te, i) => {
      const r = rank(exerciseById.get(te.exerciseId))
      // bei gleichem Rang die spätere Übung streichen
      if (r <= lowest) {
        lowest = r
        drop = i
      }
    })
    trimmed.push(exerciseById.get(exercises[drop].exerciseId)?.name ?? exercises[drop].exerciseId)
    exercises = exercises.filter((_, i) => i !== drop)
  }
  return { template: trimmed.length ? { ...template, exercises } : template, trimmed }
}

/**
 * Korrekturfaktor für die Zeitschätzung aus echten Trainings: Median von tatsächlicher zu
 * geschätzter Dauer. Braucht mindestens drei brauchbare Einheiten, sonst bleibt es beim alten Wert.
 */
export function learnDurationFactor(samples: { actualMinutes: number; estimatedMinutes: number }[], current = 1): number {
  const ratios = samples
    .filter((s) => s.actualMinutes >= 5 && s.estimatedMinutes >= 5)
    .map((s) => s.actualMinutes / s.estimatedMinutes)
    .sort((a, b) => a - b)
  if (ratios.length < 3) return current
  const mid = Math.floor(ratios.length / 2)
  const median = ratios.length % 2 ? ratios[mid] : (ratios[mid - 1] + ratios[mid]) / 2
  return Math.round(Math.min(1.6, Math.max(0.7, median)) * 100) / 100
}
