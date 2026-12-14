import type { Exercise, TemplateExercise } from '../types.ts'

/**
 * Änderungen an der Übungsliste vor dem Start eines Trainings. Reine Funktionen: Die Vorlage
 * bleibt, wie sie ist, die geänderte Liste gilt nur für dieses eine Training.
 */

/** Sätze und Wiederholungsbereich einer Übung. Hält die Werte stimmig (1–10 Sätze, von ≤ bis). */
export function patchDraft(list: TemplateExercise[], exerciseId: string, patch: Partial<Pick<TemplateExercise, 'sets' | 'repMin' | 'repMax'>>): TemplateExercise[] {
  return list.map((te) => {
    if (te.exerciseId !== exerciseId) return te
    const next = { ...te, ...patch }
    next.sets = Math.min(10, Math.max(1, Math.round(next.sets)))
    next.repMin = Math.max(1, Math.round(next.repMin))
    next.repMax = Math.max(1, Math.round(next.repMax))
    if (patch.repMin !== undefined && next.repMin > next.repMax) next.repMax = next.repMin
    if (patch.repMax !== undefined && next.repMax < next.repMin) next.repMin = next.repMax
    return next
  })
}

/** Tauscht eine Übung. Sätze und Supersatz bleiben, der Wiederholungsbereich kommt von der neuen Übung. */
export function replaceInDraft(list: TemplateExercise[], exerciseId: string, replacement: Exercise): TemplateExercise[] {
  if (list.some((te) => te.exerciseId === replacement.id)) return list
  return list.map((te) => (te.exerciseId === exerciseId ? { ...te, exerciseId: replacement.id, repMin: replacement.repMin, repMax: replacement.repMax, amrap: undefined } : te))
}

/** Entfernt eine Übung. Die letzte bleibt, ein leeres Workout wäre nicht startbar. Ein Supersatz mit nur noch einer Übung löst sich auf. */
export function removeFromDraft(list: TemplateExercise[], exerciseId: string): TemplateExercise[] {
  if (list.length <= 1) return list
  const next = list.filter((te) => te.exerciseId !== exerciseId).map((te) => ({ ...te }))
  for (const te of next) {
    if (te.supersetGroup && next.filter((o) => o.supersetGroup === te.supersetGroup).length === 1) delete te.supersetGroup
  }
  return next
}

export function addToDraft(list: TemplateExercise[], exercise: Exercise): TemplateExercise[] {
  if (list.some((te) => te.exerciseId === exercise.id)) return list
  return [...list, { exerciseId: exercise.id, sets: 2, repMin: exercise.repMin, repMax: exercise.repMax }]
}
