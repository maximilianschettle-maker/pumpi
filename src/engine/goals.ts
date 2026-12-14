import type { Exercise, GoalId, MuscleId, TemplateExercise, VolumeTarget, WorkoutTemplate } from '../types.ts'
import { estimateMinutes } from './duration.ts'
import { templateVolume } from './volume.ts'

export interface GoalPreset {
  label: string
  /** Wochensätze für große Muskelgruppen */
  minimum: number
  targetMin: number
  targetMax: number
  /** empfohlener Wiederholungsbereich; ohne Angabe bleibt der Bereich der Übung */
  reps?: [number, number]
  hint: string
}

/**
 * Satz-Ziele je Trainingsziel. Aufbau: 12–20 Wochensätze gelten für Trainierte als Standard
 * (Baz-Valle 2022), mehr Sätze bringen mit abnehmendem Nutzen mehr (Pelland 2026). Erhalt: sehr
 * wenig reicht, solange das Gewicht bleibt (Spiering 2021). Kraft: Zusatznutzen flacht früh ab
 * (Pelland 2026). Für Kraftausdauer gibt es keine belastbare Satz-Zahl, die Werte sind gesetzt.
 */
export const GOALS: Record<Exclude<GoalId, 'eigen'>, GoalPreset> = {
  aufbau: { label: 'Muskelaufbau', minimum: 8, targetMin: 12, targetMax: 16, reps: [6, 15], hint: 'viel Volumen, nah ans Muskelversagen' },
  ausdauer: { label: 'Kraftausdauer', minimum: 4, targetMin: 6, targetMax: 10, reps: [15, 25], hint: 'leichter, viele Wiederholungen, kurze Pausen' },
  erhalt: { label: 'Erhalt', minimum: 2, targetMin: 3, targetMax: 5, hint: 'wenige Sätze, Gewicht halten' },
  kraft: { label: 'Kraft', minimum: 3, targetMin: 5, targetMax: 8, reps: [3, 6], hint: 'schwer, wenige Wiederholungen, lange Pausen' },
}

export const GOAL_IDS: GoalId[] = ['aufbau', 'ausdauer', 'erhalt', 'kraft', 'eigen']

export function goalLabel(goal: GoalId | undefined): string {
  return !goal || goal === 'eigen' ? 'Eigene Werte' : GOALS[goal].label
}

/** Kleine Gruppen, die bei fast allem mitarbeiten, bekommen das halbe Satz-Ziel. */
const SMALL_MUSCLES = new Set(['schulter_hinten', 'waden', 'core', 'unterarme', 'schulter_vorne'])

export function isSmallTarget(target: Pick<VolumeTarget, 'muscles'>): boolean {
  return target.muscles.every((m) => SMALL_MUSCLES.has(m))
}

const half = (n: number) => Math.floor(n / 2 + 0.5)

/** Setzt das Ziel einer Gruppe und damit ihre Satz-Zahlen. „Eigene Werte" lässt die Zahlen stehen. */
export function applyGoal(target: VolumeTarget, goal: GoalId): VolumeTarget {
  if (goal === 'eigen') return { ...target, goal }
  const p = GOALS[goal]
  const f = isSmallTarget(target) ? half : (n: number) => n
  return { ...target, goal, minimum: f(p.minimum), targetMin: f(p.targetMin), targetMax: f(p.targetMax) }
}

/** Hält eigene Werte in sich stimmig: Minimum ≤ Ziel von ≤ Ziel bis. */
export function clampTarget(target: VolumeTarget): VolumeTarget {
  const targetMin = Math.max(1, Math.round(target.targetMin))
  return {
    ...target,
    targetMin,
    targetMax: Math.max(targetMin, Math.round(target.targetMax)),
    minimum: Math.min(targetMin, Math.max(0, Math.round(target.minimum))),
  }
}

export interface Budget {
  /** grob geschätzte Minuten pro Woche, um alle Ziele zu erreichen */
  needed: number
  available: number
  fits: boolean
}

/**
 * Passen die Ziele in die Wochenzeit? Grobe Schätzung: Der Standardplan zeigt, wie viele Minuten
 * ein Ziel-Satz im Schnitt kostet (Übungen zahlen meist auf mehrere Gruppen ein).
 */
export function budget(
  targets: VolumeTarget[],
  standard: WorkoutTemplate[],
  exercises: Map<string, Exercise>,
  factor: number,
  availableMinutes: number,
): Budget {
  const minutes = standard.reduce((sum, t) => sum + estimateMinutes(t, exercises, factor), 0)
  const groups = templateVolume(standard, exercises, targets).groups
  const groupSets = Object.values(groups).reduce((a, b) => a + b, 0)
  const perSet = groupSets > 0 ? minutes / groupSets : 1.5
  const needed = Math.round(targets.reduce((sum, t) => sum + t.targetMin, 0) * perSet)
  return { needed, available: availableMinutes, fits: needed <= availableMinutes }
}

export interface RepMismatch {
  exerciseId: string
  goal: Exclude<GoalId, 'eigen'>
  reps: [number, number]
}

/** Übungen, deren Wiederholungsbereich nicht zum Ziel ihres Hauptmuskels passt (keine Überschneidung). */
export function repMismatches(items: TemplateExercise[], exercises: Map<string, Exercise>, targets: VolumeTarget[]): RepMismatch[] {
  const out: RepMismatch[] = []
  for (const te of items) {
    const ex = exercises.get(te.exerciseId)
    if (!ex || te.amrap || ex.unit === 'seconds') continue
    const target = targets.find((t) => t.muscles.includes(ex.primaryMuscles[0]))
    if (!target?.goal || target.goal === 'eigen') continue
    const reps = GOALS[target.goal].reps
    if (!reps) continue
    if (te.repMax < reps[0] || te.repMin > reps[1]) out.push({ exerciseId: te.exerciseId, goal: target.goal, reps })
  }
  return out
}

/** Bereiche, um mehrere Zielgruppen auf einmal zu wählen. `null` = alle. */
export const TARGET_SETS: { id: string; label: string; muscles: MuscleId[] | null }[] = [
  { id: 'alle', label: 'Alle', muscles: null },
  { id: 'oberkoerper', label: 'Oberkörper', muscles: ['brust', 'ruecken_lat', 'ruecken_oben', 'schulter_vorne', 'schulter_seite', 'schulter_hinten', 'bizeps', 'trizeps', 'unterarme'] },
  { id: 'unterkoerper', label: 'Unterkörper', muscles: ['quads', 'hamstrings', 'glutes', 'adduktoren', 'waden'] },
  { id: 'push', label: 'Push (Drücken)', muscles: ['brust', 'schulter_vorne', 'schulter_seite', 'trizeps'] },
  { id: 'pull', label: 'Pull (Ziehen)', muscles: ['ruecken_lat', 'ruecken_oben', 'schulter_hinten', 'bizeps', 'unterarme'] },
  { id: 'beine', label: 'Beine', muscles: ['quads', 'hamstrings', 'adduktoren', 'waden'] },
  { id: 'po', label: 'Po', muscles: ['glutes'] },
  { id: 'schultern', label: 'Schultern', muscles: ['schulter_vorne', 'schulter_seite', 'schulter_hinten'] },
  { id: 'arme', label: 'Arme', muscles: ['bizeps', 'trizeps', 'unterarme'] },
  { id: 'rumpf', label: 'Rumpf', muscles: ['core', 'unterer_ruecken'] },
]

/** IDs der Zielgruppen, die zu einem Bereich gehören. */
export function targetsInSet(targets: VolumeTarget[], setId: string): string[] {
  const set = TARGET_SETS.find((s) => s.id === setId)
  if (!set) return []
  return targets.filter((t) => set.muscles === null || t.muscles.some((m) => set.muscles!.includes(m))).map((t) => t.id)
}

/** Abschnitte der Ziele-Liste: jede Zielgruppe steht in genau einem. */
export const TARGET_REGIONS: { id: string; label: string; muscles: MuscleId[] }[] = [
  { id: 'druecken', label: 'Oberkörper, Drücken', muscles: ['brust', 'schulter_vorne', 'schulter_seite', 'trizeps'] },
  { id: 'ziehen', label: 'Oberkörper, Ziehen', muscles: ['ruecken_lat', 'ruecken_oben', 'schulter_hinten', 'bizeps', 'unterarme'] },
  { id: 'beine', label: 'Beine und Po', muscles: ['quads', 'hamstrings', 'glutes', 'adduktoren', 'waden'] },
  { id: 'rumpf', label: 'Rumpf', muscles: ['core', 'unterer_ruecken'] },
]

/** Zielgruppen nach Abschnitt, in der Reihenfolge der Abschnitte. Leere Abschnitte fehlen. */
export function targetsByRegion(targets: VolumeTarget[]): { id: string; label: string; targets: VolumeTarget[] }[] {
  const regionOf = (t: VolumeTarget) => TARGET_REGIONS.find((r) => r.muscles.includes(t.muscles[0]))?.id ?? 'rumpf'
  return TARGET_REGIONS.map((r) => ({ id: r.id, label: r.label, targets: targets.filter((t) => regionOf(t) === r.id) })).filter((r) => r.targets.length > 0)
}
