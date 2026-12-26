import type { Exercise, Location, Preference, TemplateExercise, WorkoutTemplate } from '../types.ts'
import type { PumpiDB } from './schema.ts'

async function change(db: PumpiDB, templateId: string, fn: (exercises: TemplateExercise[]) => TemplateExercise[]): Promise<void> {
  await db.transaction('rw', db.templates, async () => {
    const template = await db.templates.get(templateId)
    if (template) await db.templates.update(templateId, { exercises: fn(template.exercises) })
  })
}

/** Sätze und Wiederholungsbereich einer Übung in der Vorlage. Hält die Werte stimmig (1–10 Sätze, von ≤ bis). */
export function patchTemplateExercise(
  db: PumpiDB,
  templateId: string,
  exerciseId: string,
  patch: Partial<Pick<TemplateExercise, 'sets' | 'repMin' | 'repMax'>>,
): Promise<void> {
  return change(db, templateId, (list) =>
    list.map((te) => {
      if (te.exerciseId !== exerciseId) return te
      const next = { ...te, ...patch }
      next.sets = Math.min(10, Math.max(1, Math.round(next.sets)))
      next.repMin = Math.max(1, Math.round(next.repMin))
      next.repMax = Math.max(1, Math.round(next.repMax))
      if (patch.repMin !== undefined && next.repMin > next.repMax) next.repMax = next.repMin
      if (patch.repMax !== undefined && next.repMax < next.repMin) next.repMin = next.repMax
      return next
    }),
  )
}

/** Tauscht eine Übung dauerhaft. Sätze und Supersatz bleiben, der Wiederholungsbereich kommt von der neuen Übung. */
export function replaceTemplateExercise(db: PumpiDB, templateId: string, exerciseId: string, replacement: Exercise): Promise<void> {
  return change(db, templateId, (list) =>
    list.some((te) => te.exerciseId === replacement.id)
      ? list
      : list.map((te) =>
          te.exerciseId === exerciseId ? { ...te, exerciseId: replacement.id, repMin: replacement.repMin, repMax: replacement.repMax, amrap: undefined } : te,
        ),
  )
}

/** Entfernt eine Übung. Die letzte bleibt, eine leere Vorlage wäre nicht startbar. */
export function removeTemplateExercise(db: PumpiDB, templateId: string, exerciseId: string): Promise<void> {
  return change(db, templateId, (list) => (list.length > 1 ? list.filter((te) => te.exerciseId !== exerciseId) : list))
}

export function addTemplateExercise(db: PumpiDB, templateId: string, exercise: Exercise): Promise<void> {
  return change(db, templateId, (list) =>
    list.some((te) => te.exerciseId === exercise.id) ? list : [...list, { exerciseId: exercise.id, sets: 2, repMin: exercise.repMin, repMax: exercise.repMax }],
  )
}

export async function setTemplatePreference(db: PumpiDB, templateId: string, preference: Preference): Promise<void> {
  await db.templates.update(templateId, { preference })
}

/** Ersetzt die ganze Übungsliste (Sortieren, Verschieben, Supersätze, Ein-Tap-Lösungen). */
export function setTemplateExercises(db: PumpiDB, templateId: string, exercises: TemplateExercise[]): Promise<void> {
  return change(db, templateId, () => exercises)
}

/** Legt ein eigenes Workout an. */
export async function createTemplate(db: PumpiDB, input: { name: string; location: Location; exercises: TemplateExercise[] }): Promise<WorkoutTemplate> {
  const template: WorkoutTemplate = {
    id: `user-${crypto.randomUUID()}`,
    name: input.name.trim() || 'Mein Workout',
    location: input.location,
    isStandard: false,
    preference: 'neutral',
    source: 'user',
    exercises: input.exercises,
  }
  await db.templates.add(template)
  return template
}

/** Kopie zum Abändern. Die Kopie gehört nie zum Standardplan. */
export async function duplicateTemplate(db: PumpiDB, templateId: string): Promise<WorkoutTemplate | undefined> {
  const original = await db.templates.get(templateId)
  if (!original) return undefined
  const copy = await createTemplate(db, { name: `${original.name} (Kopie)`, location: original.location, exercises: original.exercises.map((te) => ({ ...te })) })
  if (original.note) await db.templates.update(copy.id, { note: original.note })
  return copy
}

/**
 * Speichert ein Flexibility-Workout so, wie es gerade angepasst ist, als eigenes Workout. Es bleibt bei Flexibility & Mobility
 * (nie in Empfehlung oder Wochenplaner) und lässt sich wieder löschen; das mitgelieferte Original bleibt unberührt.
 */
export async function saveFlexCopy(db: PumpiDB, original: WorkoutTemplate, name: string, exercises: TemplateExercise[]): Promise<WorkoutTemplate> {
  const copy: WorkoutTemplate = {
    id: crypto.randomUUID(),
    name: name.trim() || `${original.name} (eigene Fassung)`,
    location: original.location,
    isStandard: false,
    preference: 'neutral',
    source: 'user',
    sport: 'stretching',
    flexKind: original.flexKind,
    note: original.note,
    exercises: exercises.map((te) => ({ ...te })),
  }
  await db.templates.add(copy)
  return copy
}

export async function renameTemplate(db: PumpiDB, templateId: string, name: string): Promise<void> {
  if (name.trim()) await db.templates.update(templateId, { name: name.trim() })
}

/** Löscht eine Vorlage. Der Standardplan bleibt; Termine, auf denen sie fest lag, plant die App wieder selbst. */
export async function deleteTemplate(db: PumpiDB, templateId: string): Promise<boolean> {
  return db.transaction('rw', db.templates, db.slots, async () => {
    const template = await db.templates.get(templateId)
    if (!template || template.isStandard) return false
    await db.templates.delete(templateId)
    await db.slots.filter((s) => s.assignedTemplateId === templateId).modify((s) => {
      delete s.assignedTemplateId
    })
    return true
  })
}
