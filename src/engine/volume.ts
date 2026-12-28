import type { Exercise, MuscleId, SetLog, VolumeTarget, WorkoutTemplate } from '../types.ts'

/** Hauptmuskel zählt einen vollen Satz, Nebenmuskel einen halben. */
export const PRIMARY_WEIGHT = 1
export const SECONDARY_WEIGHT = 0.5

export type Ampel = 'gruen' | 'gelb' | 'rot'

export interface VolumeItem {
  exercise: Exercise
  sets: number
}

export interface VolumeCount {
  /** Sätze je einzelnem Muskel */
  muscles: Partial<Record<MuscleId, number>>
  /** Sätze je Zielgruppe (Schlüssel = VolumeTarget.id) */
  groups: Record<string, number>
  /** davon direkte Sätze je Zielgruppe: nur Übungen, bei denen die Gruppe Hauptmuskel ist */
  direct: Record<string, number>
}

/**
 * Gruppen, die fast nur „nebenbei" auf ihr Wochenziel kommen können (Arme über Drücken und Ziehen).
 * Für sie zeigt die App die direkten Sätze eigens an und empfiehlt eine Mindestzahl (SPEC.md 19).
 */
export const DIRECT_GROUPS = ['bizeps', 'trizeps']
/** Direkte Sätze pro Woche, unter denen die App eine eigene Arm-Übung vorschlägt (eigene Setzung, keine Norm). */
export const DIRECT_MIN = 4

/** Anteil eines Satzes dieser Übung, der auf den Muskel entfällt (1, 0,5 oder 0). */
export function muscleWeight(exercise: Exercise, muscle: MuscleId): number {
  if (exercise.primaryMuscles.includes(muscle)) return PRIMARY_WEIGHT
  if (exercise.secondaryMuscles.includes(muscle)) return SECONDARY_WEIGHT
  return 0
}

/**
 * Anteil eines Satzes für eine Zielgruppe. Fasst die Gruppe mehrere Muskeln zusammen
 * (Rücken = Lat + oberer Rücken), zählt der höchste Einzelwert und nicht die Summe.
 * Sonst würde ein Satz Kabelrudern als zwei Rücken-Sätze zählen.
 */
export function groupWeight(exercise: Exercise, muscles: MuscleId[]): number {
  let max = 0
  for (const m of muscles) max = Math.max(max, muscleWeight(exercise, m))
  return max
}

export function countVolume(items: VolumeItem[], targets: VolumeTarget[]): VolumeCount {
  const muscles: Partial<Record<MuscleId, number>> = {}
  const groups: Record<string, number> = {}
  const direct: Record<string, number> = {}
  for (const t of targets) {
    groups[t.id] = 0
    direct[t.id] = 0
  }
  for (const { exercise, sets } of items) {
    if (sets <= 0) continue
    for (const m of exercise.primaryMuscles) muscles[m] = (muscles[m] ?? 0) + sets * PRIMARY_WEIGHT
    for (const m of exercise.secondaryMuscles) {
      if (exercise.primaryMuscles.includes(m)) continue
      muscles[m] = (muscles[m] ?? 0) + sets * SECONDARY_WEIGHT
    }
    for (const t of targets) {
      const w = groupWeight(exercise, t.muscles)
      groups[t.id] += sets * w
      if (w === PRIMARY_WEIGHT) direct[t.id] += sets
    }
  }
  return { muscles, groups, direct }
}

/** Übungen einer Vorlage als Zähl-Einträge. Unbekannte Übungen werden übersprungen. */
export function templateItems(template: WorkoutTemplate, exerciseById: Map<string, Exercise>): VolumeItem[] {
  const items: VolumeItem[] = []
  for (const te of template.exercises) {
    const exercise = exerciseById.get(te.exerciseId)
    if (exercise) items.push({ exercise, sets: te.sets })
  }
  return items
}

export function templateVolume(
  templates: WorkoutTemplate[],
  exerciseById: Map<string, Exercise>,
  targets: VolumeTarget[],
): VolumeCount {
  return countVolume(
    templates.flatMap((t) => templateItems(t, exerciseById)),
    targets,
  )
}

/** Ampel: grün ab Ziel, gelb ab Minimum, darunter rot. */
export function ampel(sets: number, target: VolumeTarget): Ampel {
  if (sets >= target.targetMin) return 'gruen'
  if (sets >= target.minimum) return 'gelb'
  return 'rot'
}

/** Was bis zum Ziel fehlt. Überschuss zählt nicht negativ. */
export function deficit(sets: number, target: VolumeTarget): number {
  return Math.max(0, target.targetMin - sets)
}

/** Geloggte harte Sätze im Zeitraum [from, to]. Deload-Sätze zählen nicht. */
export function loggedVolume(
  logs: SetLog[],
  exerciseById: Map<string, Exercise>,
  targets: VolumeTarget[],
  from: Date,
  to: Date,
): VolumeCount {
  const a = from.toISOString()
  const b = to.toISOString()
  const items: VolumeItem[] = []
  for (const l of logs) {
    if (l.isDeload || l.loggedAt < a || l.loggedAt > b) continue
    const exercise = exerciseById.get(l.exerciseId)
    if (exercise) items.push({ exercise, sets: 1 })
  }
  return countVolume(items, targets)
}

/**
 * Speichert die Reihenfolge der Zielgruppen. `shown` sind die sichtbaren Gruppen in neuer Reihenfolge:
 * sie tauschen untereinander die Plätze, ausgeblendete Gruppen behalten ihren.
 */
export function reorderTargets(all: VolumeTarget[], shown: string[]): { id: string; order: number }[] {
  const sorted = [...all].sort((a, b) => a.order - b.order).map((t) => t.id)
  const queue = [...shown]
  return sorted.map((id) => (shown.includes(id) ? queue.shift()! : id)).map((id, order) => ({ id, order }))
}
