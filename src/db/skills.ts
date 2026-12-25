import { mySkills, type Skill } from '../sports/skills.ts'
import { profileOf } from '../sports/profile.ts'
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

/** Das Workout, in das ein neuer Skill kommt, wenn seine Übung noch in keinem steht. */
export const SKILL_TEMPLATE_ID = 'cali-skills'
const SKILL_SETS = 3

/**
 * Nimmt einen Skill aus der Bibliothek in „Meine Skills" und setzt die Stufe, auf der man einsteigt.
 * Steht noch keine Stufe der Leiter in einem Workout, kommt die Übung ans Ende von „Calisthenics Skills".
 */
export async function addSkill(db: PumpiDB, skill: Skill, index = 0): Promise<void> {
  await db.transaction('rw', db.settings, db.templates, db.exercises, async () => {
    const settings = await db.settings.get('main')
    const mine = mySkills(profileOf(settings), settings?.mySkills).map((s) => s.id)
    if (!mine.includes(skill.id)) await db.settings.update('main', { mySkills: [...mine, skill.id] })
    await setSkillStage(db, skill, index)
    const ladder = new Set(skill.stages.map((s) => s.exerciseId))
    const templates = await db.templates.toArray()
    if (templates.some((t) => t.exercises.some((te) => ladder.has(te.exerciseId)))) return
    const home = templates.find((t) => t.id === SKILL_TEMPLATE_ID)
    const stage = skill.stages[Math.min(Math.max(0, index), skill.stages.length - 1)]
    const exercise = await db.exercises.get(stage.exerciseId)
    if (!home || !exercise) return
    await db.templates.update(home.id, { exercises: [...home.exercises, { exerciseId: exercise.id, sets: SKILL_SETS, repMin: exercise.repMin, repMax: exercise.repMax }] })
  })
}

/**
 * Nimmt einen Skill aus „Meine Skills". Die Stufe bleibt gemerkt. Seine Übung verschwindet nur aus
 * „Calisthenics Skills" (solange dort etwas übrig bleibt); in anderen Workouts ist sie eine normale Übung und bleibt.
 */
export async function removeSkill(db: PumpiDB, skill: Skill): Promise<void> {
  await db.transaction('rw', db.settings, db.templates, async () => {
    const settings = await db.settings.get('main')
    const mine = mySkills(profileOf(settings), settings?.mySkills).map((s) => s.id)
    await db.settings.update('main', { mySkills: mine.filter((id) => id !== skill.id) })
    const ladder = new Set(skill.stages.map((s) => s.exerciseId))
    const home = await db.templates.get(SKILL_TEMPLATE_ID)
    if (!home) return
    const rest = home.exercises.filter((te) => !ladder.has(te.exerciseId))
    if (rest.length > 0 && rest.length < home.exercises.length) await db.templates.update(home.id, { exercises: rest })
  })
}
