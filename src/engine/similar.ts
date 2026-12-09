import type { Equipment, Exercise, Location } from '../types.ts'

// Equipment-Nähe: freie Gewichte, geführte Geräte, Körpergewicht
const FAMILY: Record<Equipment, number> = { barbell: 0, dumbbell: 0, machine: 1, cable: 1, bodyweight: 2, vest: 2 }

function equipmentDistance(a: Equipment, b: Equipment): number {
  if (a === b) return 0
  return FAMILY[a] === FAMILY[b] ? 1 : 2
}

/**
 * Ähnliche Übungen als Ersatz: am selben Ort möglich und der erste Hauptmuskel stimmt überein.
 * Sortiert nach: gleiche Hauptmuskeln zuerst, dann Equipment-Nähe, dann Stammübungen, dann Name.
 */
export function similarExercises(original: Exercise, all: Exercise[], location: Location, excludeIds: string[] = []): Exercise[] {
  const main = original.primaryMuscles[0]
  const exclude = new Set([original.id, ...excludeIds])
  const samePrimaries = (e: Exercise) =>
    e.primaryMuscles.length === original.primaryMuscles.length && e.primaryMuscles.every((m) => original.primaryMuscles.includes(m))
  return all
    .filter((e) => !exclude.has(e.id) && e.locations.includes(location) && e.primaryMuscles.includes(main))
    .sort(
      (a, b) =>
        Number(samePrimaries(b)) - Number(samePrimaries(a)) ||
        equipmentDistance(a.equipment, original.equipment) - equipmentDistance(b.equipment, original.equipment) ||
        Number(b.isStaple) - Number(a.isStaple) ||
        a.name.localeCompare(b.name, 'de'),
    )
}
