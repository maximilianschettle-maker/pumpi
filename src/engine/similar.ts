import type { Equipment, Exercise, Location, MuscleId } from '../types.ts'

// Equipment-Nähe: freie Gewichte, geführte Geräte, Körpergewicht
const FAMILY: Record<Equipment, number> = { barbell: 0, dumbbell: 0, machine: 1, cable: 1, bodyweight: 2, vest: 2, band: 1 }

function equipmentDistance(a: Equipment, b: Equipment): number {
  if (a === b) return 0
  return FAMILY[a] === FAMILY[b] ? 1 : 2
}

/**
 * Wie nah eine Übung am Original liegt: 0 = trainiert dessen ersten Hauptmuskel als Hauptmuskel,
 * 1 = einen anderen seiner Hauptmuskeln, 2 = den ersten Hauptmuskel nur nebenbei. Sonst kein Ersatz.
 */
function tier(original: Exercise, e: Exercise): number | undefined {
  const main = original.primaryMuscles[0]
  if (e.primaryMuscles.includes(main)) return 0
  if (e.primaryMuscles.some((m) => original.primaryMuscles.includes(m))) return 1
  if (e.secondaryMuscles.includes(main)) return 2
  return undefined
}

/**
 * Ähnliche Übungen als Ersatz: am selben Ort möglich und der erste Hauptmuskel stimmt überein.
 * Mit `loose` auch Übungen, die nur einen anderen Hauptmuskel teilen oder den Muskel nebenbei trainieren.
 * Sortiert nach: Nähe zum Original (erster Hauptmuskel zuerst), gleiche Hauptmuskeln, Equipment-Nähe, Stammübungen, Name.
 */
export function similarExercises(original: Exercise, all: Exercise[], location: Location, excludeIds: string[] = [], loose = false): Exercise[] {
  const exclude = new Set([original.id, ...excludeIds])
  const samePrimaries = (e: Exercise) =>
    e.primaryMuscles.length === original.primaryMuscles.length && e.primaryMuscles.every((m) => original.primaryMuscles.includes(m))
  return all
    .filter((e) => !exclude.has(e.id) && e.locations.includes(location) && (loose ? tier(original, e) !== undefined : tier(original, e) === 0))
    .sort(
      (a, b) =>
        tier(original, a)! - tier(original, b)! ||
        Number(samePrimaries(b)) - Number(samePrimaries(a)) ||
        equipmentDistance(a.equipment, original.equipment) - equipmentDistance(b.equipment, original.equipment) ||
        Number(b.isStaple) - Number(a.isStaple) ||
        a.name.localeCompare(b.name, 'de'),
    )
}

/**
 * Übungen für eine Muskelgruppe an einem Ort: zuerst die, die den Muskel als Hauptmuskel trainieren,
 * danach die, bei denen er nur mitarbeitet. Innerhalb davon Stammübungen zuerst, dann nach Name.
 */
export function exercisesForMuscle(muscle: MuscleId, all: Exercise[], location: Location, excludeIds: string[] = []): { exercise: Exercise; primary: boolean }[] {
  const exclude = new Set(excludeIds)
  return all
    .filter((e) => !exclude.has(e.id) && e.locations.includes(location) && (e.primaryMuscles.includes(muscle) || e.secondaryMuscles.includes(muscle)))
    .map((exercise) => ({ exercise, primary: exercise.primaryMuscles.includes(muscle) }))
    .sort((a, b) => Number(b.primary) - Number(a.primary) || Number(b.exercise.isStaple) - Number(a.exercise.isStaple) || a.exercise.name.localeCompare(b.exercise.name, 'de'))
}

// Bewegungen, von denen ein Workout nur eine Fassung braucht: zwei Dips-Arten oder zwei Klimmzug-Arten
// hintereinander bringen kaum mehr als zusätzliche Sätze derselben Übung.
const SAME_MOVE = [/dips/i, /klimmz|chin-up/i]

/** Wahr, wenn beide Übungen Fassungen derselben Bewegung sind (Dips, Klimmzüge). */
export function sameMove(a: Pick<Exercise, 'name'>, b: Pick<Exercise, 'name'>): boolean {
  return SAME_MOVE.some((r) => r.test(a.name) && r.test(b.name))
}

