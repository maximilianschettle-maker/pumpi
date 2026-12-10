import type { Skill } from '../sports/skills.ts'
import type { PumpiDB } from './schema.ts'

/**
 * Setzt die Stufe eines Skills und tauscht in allen Vorlagen die bisherige Stufen-Übung gegen die neue.
 * Sätze bleiben, der Wiederholungs- bzw. Sekundenbereich kommt von der neuen Übung.
 */
export async function setSkillStage(db: PumpiDB, skill: Skill, index: number): Promise<void> {
  const target = skill.stages[Math.min(Math.max(0, index), skill.stages.length - 1)]
  const ladder = new Set(skill.stages.map((s) => s.exerciseId))
  await db.transaction('rw', db.settings, db.templates, db.exercises, async () => {
    const exercise = await db.exercises.get(target.exerciseId)
    if (!exercise) return
    for (const t of await db.templates.toArray()) {
      if (!t.exercises.some((te) => ladder.has(te.exerciseId) && te.exerciseId !== exercise.id)) continue
      let placed = t.exercises.some((te) => te.exerciseId === exercise.id)
      const next = []
      for (const te of t.exercises) {
        if (!ladder.has(te.exerciseId) || te.exerciseId === exercise.id) next.push(te)
        else if (!placed) {
          // eine Übung steht höchstens einmal in der Vorlage
          placed = true
          next.push({ ...te, exerciseId: exercise.id, repMin: exercise.repMin, repMax: exercise.repMax, amrap: undefined })
        }
      }
      await db.templates.update(t.id, { exercises: next })
    }
    const settings = await db.settings.get('main')
    await db.settings.update('main', { skillStages: { ...settings?.skillStages, [skill.id]: skill.stages.indexOf(target) } })
  })
}
