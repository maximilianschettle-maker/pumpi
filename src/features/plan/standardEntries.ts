import { sortStandard } from '../../db/week.ts'
import type { AvailabilitySlot, Location, SportId, TrainingKind, WorkoutTemplate } from '../../types.ts'

export interface Entry {
  key: number
  /** '' = Training mit Übungen; sonst fester Termin dieser Sportart */
  sport: SportId | ''
  weekday: number
  time: string
  location: Location
  minutes: number
  /** '' = die App wählt das Workout */
  templateId: string
  /** nur bei Trainingsterminen: nur Kraft oder nur Calisthenics; '' = beides möglich */
  kind: TrainingKind | ''
}

/**
 * Die gespeicherte Standardwoche als Einträge. Solange der Plan noch nie selbst zusammengestellt wurde,
 * stehen die Workouts des eingebauten Standardplans an ihren Wochentagen, damit man vom Ist-Stand aus ändert.
 */
export function toEntries(slots: AvailabilitySlot[], templates: WorkoutTemplate[], custom: boolean): Entry[] {
  const used = new Set<string>()
  return sortStandard(slots).map((s, key) => {
    // Flexibility-Termine tragen ein Flexibility-Workout; das steht nicht in der Liste der Kraft-Vorlagen
    let templateId = s.templateId && (s.sport === 'stretching' || templates.some((t) => t.id === s.templateId)) ? s.templateId : ''
    if (!custom && !s.sport && !templateId) {
      const match = templates.find((t) => t.isStandard && t.preferredSlot?.weekday === s.weekday && t.location === s.location && !used.has(t.id))
      if (match) {
        used.add(match.id)
        templateId = match.id
      }
    }
    return { key, sport: s.sport ?? '', weekday: s.weekday, time: s.time, location: s.location, minutes: s.maxMinutes, templateId, kind: s.sport ? '' : (s.kind ?? '') }
  })
}
