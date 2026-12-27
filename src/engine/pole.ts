import type { PoleFigure, PoleTheme } from '../sports/pole/types.ts'
import type { PoleCell, PoleProgress, PoleStage, WorkoutTemplate } from '../types.ts'

export const POLE_STAGES: { id: PoleStage; label: string; short: string }[] = [
  { id: 0, label: 'Noch nicht', short: 'offen' },
  { id: 1, label: 'Mit Hilfestellung', short: 'mit Hilfe' },
  { id: 2, label: 'Selbstständig', short: 'allein' },
  { id: 3, label: 'Sicher beherrscht', short: 'sicher' },
  { id: 4, label: 'In Kombinationen', short: 'in Kombis' },
]

export const POLE_QUALITY: { id: 1 | 2 | 3; label: string }[] = [
  { id: 1, label: 'Wackelig' },
  { id: 2, label: 'Ordentlich' },
  { id: 3, label: 'Sauber' },
]

/** Ab diesem Stand gilt eine Figur als Grundlage für die nächste. */
export const POLE_SOLID: PoleStage = 3

const MODE_LABEL = { static: 'Static', spinning: 'Spinning' } as const
const SIDE_LABEL = { links: 'Links', rechts: 'Rechts', beide: '' } as const

/** Die Felder, in denen der Stand einer Figur steht: je Seite (falls die Figur Seiten hat) und Stangenart. */
export function poleCells(figure: Pick<PoleFigure, 'sides' | 'modes'>): { id: PoleCell; side: string; mode: string }[] {
  const sides = figure.sides === false ? (['beide'] as const) : (['links', 'rechts'] as const)
  const modes = figure.modes?.length ? figure.modes : (['static', 'spinning'] as const)
  return sides.flatMap((side) => modes.map((mode) => ({ id: `${side}-${mode}` as PoleCell, side: SIDE_LABEL[side], mode: MODE_LABEL[mode] })))
}

/** Höchster Stand über alle Seiten und Stangenarten. */
export function bestStage(progress: PoleProgress | undefined): PoleStage {
  return Math.max(0, ...Object.values(progress?.stages ?? {})) as PoleStage
}

/**
 * Stand der schwächeren Seite an der Stangenart, an der die Figur am weitesten ist: Erst wenn beide Seiten
 * so weit sind, sitzt die Figur wirklich. Ohne Seiten gleich dem höchsten Stand.
 */
export function bothSidesStage(figure: Pick<PoleFigure, 'sides' | 'modes'>, progress: PoleProgress | undefined): PoleStage {
  if (figure.sides === false) return bestStage(progress)
  const stages = progress?.stages ?? {}
  const modes = figure.modes?.length ? figure.modes : (['static', 'spinning'] as const)
  return Math.max(0, ...modes.map((m) => Math.min(stages[`links-${m}`] ?? 0, stages[`rechts-${m}`] ?? 0))) as PoleStage
}

/** Seite, die hinterherhinkt (mindestens eine Stufe Abstand an derselben Stangenart); sonst `undefined`. */
export function weakerSide(figure: Pick<PoleFigure, 'sides' | 'modes'>, progress: PoleProgress | undefined): 'links' | 'rechts' | undefined {
  if (figure.sides === false) return undefined
  const stages = progress?.stages ?? {}
  let diff = 0
  for (const m of figure.modes?.length ? figure.modes : (['static', 'spinning'] as const)) diff += (stages[`links-${m}`] ?? 0) - (stages[`rechts-${m}`] ?? 0)
  return diff > 0 ? 'rechts' : diff < 0 ? 'links' : undefined
}

/** Voraussetzungen, die noch nicht sicher sitzen. Unbekannte IDs fallen weg. */
export function openPrerequisites(figure: Pick<PoleFigure, 'prerequisites'>, byId: Map<string, PoleFigure>, progress: Record<string, PoleProgress> | undefined): PoleFigure[] {
  return (figure.prerequisites ?? []).flatMap((id) => {
    const f = byId.get(id)
    return f && bestStage(progress?.[id]) < POLE_SOLID ? [f] : []
  })
}

/** Figuren, an denen gearbeitet wird und die noch nicht sicher sitzen. */
export function figuresInWork(mine: string[] | undefined, byId: Map<string, PoleFigure>, progress: Record<string, PoleProgress> | undefined): PoleFigure[] {
  return (mine ?? []).flatMap((id) => {
    const f = byId.get(id)
    return f && bestStage(progress?.[id]) < POLE_SOLID ? [f] : []
  })
}

export interface PoleWorkoutLinks {
  /** Workouts, die genau auf eine Figur vorbereiten (Skill-Specific Conditioning) */
  byFigure: Record<string, string[]>
  /** Workouts je körperlichem Thema, das beste zuerst */
  byTheme: Partial<Record<PoleTheme, string[]>>
}

/** Passende Workouts für eine Figur: erst die genau auf sie zugeschnittenen, dann die zu ihren Themen. Ohne Doppelte. */
export function workoutsForFigure<T extends Pick<WorkoutTemplate, 'id'>>(figure: Pick<PoleFigure, 'id' | 'themes'>, links: PoleWorkoutLinks, templates: T[], limit = 6): T[] {
  const byId = new Map(templates.map((t) => [t.id, t]))
  const ids = [...(links.byFigure[figure.id] ?? []), ...figure.themes.flatMap((t) => (links.byTheme[t] ?? []).slice(0, 2))]
  return [...new Set(ids)].flatMap((id) => byId.get(id) ?? []).slice(0, limit)
}

/**
 * Empfehlung für die Figuren, an denen gearbeitet wird: Workouts, sortiert danach, wie vielen dieser Figuren sie dienen.
 * Ein genau zugeschnittenes Workout zählt doppelt.
 */
export function recommendedWorkouts<T extends Pick<WorkoutTemplate, 'id'>>(figures: Pick<PoleFigure, 'id' | 'name' | 'themes'>[], links: PoleWorkoutLinks, templates: T[], limit = 5): { template: T; for: string[] }[] {
  const score = new Map<string, { points: number; for: string[] }>()
  const add = (id: string, points: number, name: string) => {
    const e = score.get(id) ?? { points: 0, for: [] }
    e.points += points
    if (!e.for.includes(name)) e.for.push(name)
    score.set(id, e)
  }
  for (const f of figures) {
    for (const id of links.byFigure[f.id] ?? []) add(id, 2, f.name)
    for (const theme of f.themes) for (const id of (links.byTheme[theme] ?? []).slice(0, 2)) add(id, 1, f.name)
  }
  const byId = new Map(templates.map((t) => [t.id, t]))
  return [...score.entries()]
    .sort((a, b) => b[1].points - a[1].points)
    .flatMap(([id, e]) => {
      const template = byId.get(id)
      return template ? [{ template, for: e.for }] : []
    })
    .slice(0, limit)
}
