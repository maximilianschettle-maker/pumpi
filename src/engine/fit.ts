import { exerciseActive, profileOf } from '../sports/profile.ts'
import { activeSkills } from '../sports/skills.ts'
import type { Exercise, Settings, WorkoutTemplate } from '../types.ts'
import { applyGear, withGear, withoutVest } from './gear.ts'
import { similarExercises } from './similar.ts'

/**
 * Passt mitgelieferte Home-Workouts an das Equipment zu Hause an (SPEC.md 11o): Was ohne das nötige Equipment
 * nicht geht, wird gegen die ähnlichste machbare Übung getauscht, die noch nicht im Workout steht. Sätze bleiben,
 * der Wiederholungsbereich kommt von der neuen Übung. Gibt es keinen Ersatz oder ist es eine Skill-Stufe
 * (ein Skill lässt sich nicht ersetzen), fällt die Übung weg. Nichts davon wird gespeichert: mit dem Equipment
 * kommt das Original von selbst zurück. Eigene Workouts und das Gym bleiben unberührt.
 */
export function fitTemplates(templates: WorkoutTemplate[], exercises: Exercise[], settings: Pick<Settings, 'homeGear' | 'profile'> | undefined): WorkoutTemplate[] {
  const gear = settings?.homeGear
  if (!gear) return templates
  const profile = profileOf(settings)
  const byId = new Map(exercises.map((e) => [e.id, e]))
  const pool = withGear(exercises.filter((e) => exerciseActive(e, profile)), gear)
  const skills = new Set(activeSkills(profile).flatMap((s) => s.stages.map((st) => st.exerciseId)))
  const possible = (ex: Exercise) => applyGear(ex, gear)?.locations.includes('home') ?? false
  const label = (ex: Exercise) => withoutVest(ex, gear).name

  return templates.map((t) => {
    if (t.location !== 'home' || t.source !== 'seed') return t
    const used = new Set(t.exercises.map((te) => te.exerciseId))
    const adapted: NonNullable<WorkoutTemplate['adapted']> = []
    const next = t.exercises.flatMap((te) => {
      const ex = byId.get(te.exerciseId)
      if (!ex || possible(ex)) return [te]
      const taken = [...used]
      const swap = skills.has(ex.id) ? undefined : (similarExercises(ex, pool, 'home', taken)[0] ?? similarExercises(ex, pool, 'home', taken, true)[0])
      adapted.push({ from: label(ex), to: swap ? label(swap) : undefined })
      if (!swap) return []
      used.add(swap.id)
      return [{ ...te, exerciseId: swap.id, repMin: swap.repMin, repMax: swap.repMax, amrap: te.amrap && swap.unit === 'reps' ? true : undefined }]
    })
    // ohne Weste führt auch die Notiz „Gewichtsweste" in die Irre
    const note = gear.includes('weste') ? t.note : t.note?.replace(/^Gewichtsweste\.?\s*/, '') || undefined
    if (adapted.length === 0) return note === t.note ? t : { ...t, note }
    return { ...t, note, exercises: next, adapted }
  })
}

/** „Klimmzüge → Rudern unter dem Tisch, Front Lever (Tuck) entfällt" */
export function adaptedText(adapted: NonNullable<WorkoutTemplate['adapted']>): string {
  return adapted.map((a) => (a.to ? `${a.from} → ${a.to}` : `${a.from} entfällt`)).join(', ')
}
