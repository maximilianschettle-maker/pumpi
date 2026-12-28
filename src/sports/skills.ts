import { lastPerformance } from '../engine/progression.ts'
import type { ProfileEntry, SetLog, SportId, WorkoutTemplate } from '../types.ts'
import { MODULES } from './index.ts'

export interface SkillStage {
  exerciseId: string
  /** Wiederholungen oder Sekunden, die für den Aufstieg in zwei Sätzen geschafft sein müssen; fehlt bei der letzten Stufe */
  goal?: number
  /** ein bis zwei Sätze für Einsteiger: was genau man auf dieser Stufe tut und wie viel (Sätze, Wiederholungen oder Sekunden) */
  todo?: string
}

/** Anleitung für Einsteiger zu einem Skill: steht auf der Skills-Seite und in der Bibliothek. */
export interface SkillGuide {
  /** was man braucht: Ausrüstung und was vorher sitzen sollte, je ein kurzer Satz */
  needs: string[]
  /** so übst du: wie oft pro Woche, wie viele Sätze, wie lange Pause, wann aufsteigen; zwei bis vier Sätze */
  practice: string[]
  /** häufige Fehler, je ein kurzer Satz */
  mistakes: string[]
  /** Sicherheitshinweis */
  caution?: string
  /** wie lange es üblicherweise dauert, ein Satz mit ehrlicher Spanne */
  time?: string
  /** Quellen, an denen Leiter und Angaben geprüft wurden (nur geöffnete und gelesene Seiten) */
  sources?: string[]
}

/** Ein Skill ist eine Leiter von Übungen. Im Plan steht immer nur die aktuelle Stufe. */
export type SkillLevel = 'anfaenger' | 'mittel' | 'fortgeschritten'

export const SKILL_LEVELS: { id: SkillLevel; label: string; hint: string }[] = [
  { id: 'anfaenger', label: 'Anfänger', hint: 'Der Einstieg geht ohne Vorerfahrung.' },
  { id: 'mittel', label: 'Mittel', hint: 'Baut auf einer soliden Grundkraft auf.' },
  { id: 'fortgeschritten', label: 'Fortgeschritten', hint: 'Dauert Monate bis Jahre und braucht viel Kraft.' },
]

export interface Skill {
  id: string
  name: string
  sport: SportId
  /** wie schwer das Ziel der Leiter ist; danach ist die Bibliothek sortiert */
  level: SkillLevel
  /** ein Satz: was der Skill ist und was man dafür braucht */
  about: string
  /** steht bei allen in „Meine Skills", die noch nie selbst gewählt haben */
  starter?: boolean
  guide?: SkillGuide
  stages: SkillStage[]
}

/** Sätze der letzten Einheit, die das Ziel erreichen müssen. */
export const SETS_FOR_NEXT_STAGE = 2

/** Alle Skills der gewählten Sportarten (die ganze Bibliothek). */
export function activeSkills(profile: ProfileEntry[]): Skill[] {
  const active = new Set(profile.map((p) => p.sport))
  return MODULES.filter((m) => active.has(m.id)).flatMap((m) => m.skills ?? [])
}

/** Skills, an denen gerade gearbeitet wird: die selbst gewählten, ohne eigene Wahl die Start-Auswahl. */
export function mySkills(profile: ProfileEntry[], chosen: string[] | undefined): Skill[] {
  const all = activeSkills(profile)
  if (!chosen) return all.filter((s) => s.starter)
  return chosen.flatMap((id) => all.find((s) => s.id === id) ?? [])
}

/** Die Bibliothek ohne die eigenen Skills, nach Schwierigkeit gruppiert; leere Gruppen fallen weg. */
export function skillLibrary(profile: ProfileEntry[], chosen: string[] | undefined): { level: (typeof SKILL_LEVELS)[number]; skills: Skill[] }[] {
  const mine = new Set(mySkills(profile, chosen).map((s) => s.id))
  const rest = activeSkills(profile).filter((s) => !mine.has(s.id))
  return SKILL_LEVELS.map((level) => ({ level, skills: rest.filter((s) => s.level === level.id) })).filter((g) => g.skills.length > 0)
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
