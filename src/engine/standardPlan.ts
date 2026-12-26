import type { AvailabilitySlot, Exercise, Settings, VolumeTarget, WorkoutTemplate } from '../types.ts'
import { MODULE_BY_ID } from '../sports/index.ts'
import { planSlots, type Course, type PlanSlot } from './planner.ts'
import type { MuscleBlock } from './recovery.ts'
import { activityBlocks, mainMuscles, sportProfile } from './sportLoad.ts'
import { addDays, slotDate } from './time.ts'

export interface Proposal {
  /** fehlt, wenn kein gespeichertes Workout in den Termin passt: dann wählt die App von Woche zu Woche */
  templateId?: string
  /** wurde auf die Zeit des Termins gekürzt */
  trimmed: boolean
}

/** Ein Montag ohne Vorgeschichte: Der Vorschlag soll nicht davon abhängen, was zuletzt trainiert wurde. */
const REFERENCE_MONDAY = new Date(2030, 0, 7)

/**
 * Schlägt für die Trainingstermine einer Standardwoche Workouts vor. Gerechnet wird mit dem Wochenplaner
 * über zwei gleiche Wochen ohne Vorgeschichte; genommen wird die zweite, damit der Montag schon weiß,
 * was am Freitag davor dran war. Einträge anderer Sportarten zählen mit ihrer Belastung für die Erholung.
 * Liefert je Eintrag (gleiche Reihenfolge) einen Vorschlag; für Sportarten-Einträge `undefined`.
 */
export function proposeStandardWeek(input: {
  entries: AvailabilitySlot[]
  exercises: Map<string, Exercise>
  templates: WorkoutTemplate[]
  targets: VolumeTarget[]
  settings: Settings
}): (Proposal | undefined)[] {
  const { entries, settings } = input
  // neutral bewerten: der bisherige Standardplan soll den neuen Vorschlag nicht vorwegnehmen
  const templates = input.templates.filter((t) => t.source !== 'generated').map((t) => ({ ...t, isStandard: false, standardPos: undefined, preferredSlot: undefined }))
  const slots: PlanSlot[] = []
  const courses: Course[] = []
  const blocks: MuscleBlock[] = []
  for (const week of [0, 1]) {
    const monday = addDays(REFERENCE_MONDAY, week * 7)
    entries.forEach((e, i) => {
      const start = slotDate(monday, e.weekday, e.time)
      if (!e.sport) {
        slots.push({ id: `${week}:${i}`, start, location: e.location, maxMinutes: e.maxMinutes, open: true, kind: e.kind })
        return
      }
      const profile = sportProfile(e.sport, settings)
      if (!profile) return
      const name = MODULE_BY_ID.get(e.sport)?.name ?? e.sport
      courses.push({ start, name, muscles: mainMuscles(profile) })
      blocks.push(...activityBlocks(start, { minutes: e.maxMinutes }, profile, name))
    })
  }
  if (slots.length === 0) return entries.map(() => undefined)
  const plan = planSlots({ now: REFERENCE_MONDAY, slots, courses, blocks, exercises: input.exercises, templates, targets: input.targets, settings, logs: [], sessions: [] })
  const byId = new Map(plan.assignments.map((a) => [a.slot.id, a]))
  return entries.map((e, i) => {
    if (e.sport) return undefined
    const option = byId.get(`1:${i}`)?.option
    if (!option || option.template.source === 'generated') return { trimmed: false }
    return { templateId: option.template.id, trimmed: option.trimmed.length > 0 }
  })
}
