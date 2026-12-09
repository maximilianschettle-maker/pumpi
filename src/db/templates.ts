import type { Exercise, Preference, TemplateExercise } from '../types.ts'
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
