import type { FlexCondition, FlexExperience, FlexMeasure, ProfileEntry, SportId } from '../types.ts'

export type GoalGroup = 'calisthenics' | 'flexibilitaet' | 'ballett' | 'akrobatik'

export const GROUP_LABEL: Record<GoalGroup, string> = {
  calisthenics: 'Calisthenics',
  flexibilitaet: 'Flexibilität',
  ballett: 'Ballett',
  akrobatik: 'Akrobatik',
}

export const UNIT_LABEL = { cm: 'cm', grad: '°', sek: 'Sek.', wdh: 'Wdh' } as const

/** Wie ein Ziel gemessen wird. Der Aufstieg hängt am Messwert, nicht an geübten Minuten. */
export interface GoalMeasure {
  unit: keyof typeof UNIT_LABEL
  /** was gemessen wird, z. B. „Abstand Hüfte–Boden" */
  label: string
  /** 'weniger': kleinere Werte sind besser (Abstand); 'mehr': größere (Winkel, Zeit, Wiederholungen) */
  better: 'weniger' | 'mehr'
  /** links und rechts getrennt messen; die Stufe richtet sich nach der schwächeren Seite */
  sides?: boolean
  /** aktiv und passiv getrennt messen; die Stufe richtet sich nach dem passiven Wert */
  modes?: boolean
  /** so wird gemessen */
  how: string
}

export interface FlexGoal {
  id: string
  name: string
  group: GoalGroup
  /** Sportarten, unter denen das Ziel steht; eine davon im Profil reicht */
  sports: SportId[]
  about: string
  measure: GoalMeasure
  /** Meilensteine in aufsteigender Schwierigkeit: Messwert, ab dem die Stufe erreicht ist */
  steps: { label: string; value: number }[]
  /** Voraussetzungen, die nebeneinander stehen (keine feste Reihenfolge) und einzeln abgehakt werden */
  needs: { id: string; text: string }[]
  /** Workouts, die auf das Ziel hinarbeiten */
  workouts: string[]
  caution?: string
  /** Anleitung für Einsteiger: Fachbegriffe erklärt, Üben Schritt für Schritt, häufige Fehler */
  guide?: GoalGuide
}

export interface GoalGuide {
  /** Fachbegriffe, die im Text vorkommen, je mit einem erklärenden Satz in Alltagssprache */
  terms: { term: string; text: string }[]
  /** so übst du, Schritt für Schritt vom Einstieg an; drei bis fünf Schritte */
  steps: string[]
  /** häufige Fehler, je ein kurzer Satz */
  mistakes: string[]
  /** Quellen, an denen die Angaben geprüft wurden (nur geöffnete und gelesene Seiten) */
  sources?: string[]
}

/** Ziele der gewählten Sportarten. */
export function visibleGoals(goals: FlexGoal[], profile: ProfileEntry[]): FlexGoal[] {
  const active = new Set(profile.map((p) => p.sport))
  return goals.filter((g) => g.sports.some((s) => active.has(s)))
}

const reaches = (m: GoalMeasure, value: number, step: number) => (m.better === 'weniger' ? value <= step : value >= step)

/** Letzter Messwert eines Ziels, wahlweise für eine Seite und eine Art (ohne Angabe gilt ein Wert als passiv). */
export function latestMeasure(measures: FlexMeasure[], goalId: string, side?: 'links' | 'rechts', mode?: 'aktiv' | 'passiv'): FlexMeasure | undefined {
  let best: FlexMeasure | undefined
  for (const m of measures) {
    if (m.goalId !== goalId || (side && m.side !== side) || (mode && (m.mode ?? 'passiv') !== mode)) continue
    if (!best || m.at >= best.at) best = m
  }
  return best
}

export interface GoalState {
  /** erreichte Meilensteine (0 = noch keiner) */
  level: number
  /** die Werte, aus denen die Stufe folgt: bei beidseitigen Zielen je Seite einer */
  current: FlexMeasure[]
  /** beidseitig, aber erst eine Seite gemessen */
  missingSide?: 'links' | 'rechts'
}

/**
 * Stand eines Ziels: Die Stufe folgt aus dem letzten Messwert, bei beidseitigen Zielen aus der schwächeren Seite
 * (fehlt eine Seite, gibt es noch keine Stufe), bei aktiv/passiv aus dem passiven Wert.
 */
export function goalState(goal: FlexGoal, measures: FlexMeasure[]): GoalState {
  const mode = goal.measure.modes ? 'passiv' : undefined
  const sides = goal.measure.sides ? (['links', 'rechts'] as const) : ([undefined] as const)
  const current: FlexMeasure[] = []
  let missingSide: GoalState['missingSide']
  for (const side of sides) {
    const m = latestMeasure(measures, goal.id, side, mode)
    if (m) current.push(m)
    else if (side) missingSide = side
  }
  if (current.length < sides.length) return { level: 0, current, missingSide: current.length > 0 ? missingSide : undefined }
  const levelOf = (value: number) => goal.steps.filter((s) => reaches(goal.measure, value, s.value)).length
  return { level: Math.min(...current.map((m) => levelOf(m.value))), current }
}

/** Unterschied zwischen links und rechts, wenn er größer ist als ein Meilenstein-Schritt (Hinweis auf die schwächere Seite). */
export function weakerSide(goal: FlexGoal, state: GoalState): 'links' | 'rechts' | undefined {
  if (!goal.measure.sides || state.current.length < 2) return undefined
  const [a, b] = state.current
  if (a.value === b.value) return undefined
  const aWorse = goal.measure.better === 'weniger' ? a.value > b.value : a.value < b.value
  return (aWorse ? a : b).side
}

export const EXPERIENCE_LABEL: Record<FlexExperience, string> = { anfaenger: 'Anfänger', mittel: 'Mittel', fortgeschritten: 'Fortgeschritten' }
export const CONDITION_LABEL: Record<FlexCondition, string> = { pause: 'Nach einer Pause', normal: 'Normal im Training', topform: 'Gut in Form' }

/** Bis zu welcher Technik-Stufe (1–5) Übungen zur Erfahrung passen. */
export const EXPERIENCE_MAX_LEVEL: Record<FlexExperience, number> = { anfaenger: 2, mittel: 3, fortgeschritten: 5 }

/** Länge, mit der die Vorschau eines Workouts startet: nach einer Pause kurz, sonst normal. */
export function startLength(condition: FlexCondition | undefined): 'kurz' | 'normal' {
  return condition === 'pause' ? 'kurz' : 'normal'
}
