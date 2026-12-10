import { lastPerformance } from '../engine/progression.ts'
import type { ProfileEntry, SetLog, SportId, WorkoutTemplate } from '../types.ts'
import { MODULES } from './index.ts'

export interface SkillStage {
  exerciseId: string
  /** Wiederholungen oder Sekunden, die für den Aufstieg in zwei Sätzen geschafft sein müssen; fehlt bei der letzten Stufe */
  goal?: number
}

/** Ein Skill ist eine Leiter von Übungen. Im Plan steht immer nur die aktuelle Stufe. */
export interface Skill {
  id: string
  name: string
  sport: SportId
  stages: SkillStage[]
}

/** Sätze der letzten Einheit, die das Ziel erreichen müssen. */
export const SETS_FOR_NEXT_STAGE = 2

/** Skills der gewählten Sportarten. */
export function activeSkills(profile: ProfileEntry[]): Skill[] {
  const active = new Set(profile.map((p) => p.sport))
  return MODULES.filter((m) => active.has(m.id)).flatMap((m) => m.skills ?? [])
}

export function skillOfExercise(exerciseId: string, skills: Skill[]): { skill: Skill; index: number } | undefined {
  for (const skill of skills) {
    const index = skill.stages.findIndex((s) => s.exerciseId === exerciseId)
    if (index >= 0) return { skill, index }
  }
  return undefined
}

/**
 * Aktuelle Stufe: die gespeicherte; ohne gespeicherte die höchste, die in einer Vorlage steht
 * (so stimmt die Anzeige auch, wenn jemand die Übung von Hand getauscht hat); sonst die erste.
 */
export function currentStage(skill: Skill, stored: Record<string, number> | undefined, templates: Pick<WorkoutTemplate, 'exercises'>[]): number {
  const saved = stored?.[skill.id]
  if (saved !== undefined) return Math.min(Math.max(0, saved), skill.stages.length - 1)
  let highest = 0
  for (const t of templates) {
    for (const te of t.exercises) {
      const i = skill.stages.findIndex((s) => s.exerciseId === te.exerciseId)
      if (i > highest) highest = i
    }
  }
  return highest
}

/** Reif für die nächste Stufe: in der letzten Einheit haben zwei Sätze das Ziel erreicht. */
export function stageReady(skill: Skill, index: number, logs: SetLog[]): boolean {
  const stage = skill.stages[index]
  if (!stage?.goal || index >= skill.stages.length - 1) return false
  return lastPerformance(logs, stage.exerciseId).filter((l) => l.reps >= stage.goal!).length >= SETS_FOR_NEXT_STAGE
}
