import type { Exercise, MuscleId, SetLog, Settings } from '../types.ts'
import { HOUR_MS } from './time.ts'

/** Große Beinmuskeln: längere Erholung und Vorrang an Gym-Terminen. Waden zählen nicht dazu. */
export const LEG_MUSCLES: readonly MuscleId[] = ['quads', 'hamstrings', 'glutes', 'adduktoren']

/** Mi 07:00 → Fr 06:55 soll noch als 48 Stunden gelten. */
export const RECOVERY_TOLERANCE_HOURS = 2

/** Ab dieser Belastung (1–5) braucht eine Flexibility-Übung Erholung wie ein Kraftsatz. */
export const FLEX_RECOVERY_LOAD = 3

type RecoverySettings = Pick<Settings, 'legRecoveryHours' | 'upperRecoveryHours'>

export function recoveryHours(muscle: MuscleId, settings: RecoverySettings): number {
  return LEG_MUSCLES.includes(muscle) ? settings.legRecoveryHours : settings.upperRecoveryHours
}

/**
 * Letzte harte Belastung je Muskel. Nur Hauptmuskeln zählen: würden auch Nebenmuskeln
 * blockieren, wäre der Oberkörper praktisch dauernd gesperrt.
 */
export function lastLoads(logs: SetLog[], exerciseById: Map<string, Exercise>, upTo: Date): Map<MuscleId, Date> {
  const loads = new Map<MuscleId, Date>()
  const limit = upTo.toISOString()
  for (const l of logs) {
    if (l.isDeload || l.loggedAt > limit) continue
    const ex = exerciseById.get(l.exerciseId)
    if (!ex) continue
    // Flexibility-Übungen: nur was körperlich fordert, braucht Erholung (Belastung ab 3 von 5); ein leicht empfundener Satz nicht
    if (ex.flex && (ex.flex.load < FLEX_RECOVERY_LOAD || l.feel === 1)) continue
    const at = new Date(l.loggedAt)
    for (const m of ex.primaryMuscles) {
      const prev = loads.get(m)
      if (!prev || at > prev) loads.set(m, at)
    }
  }
  return loads
}

/** Zeitpunkt, ab dem der Muskel wieder hart belastet werden kann. `undefined`, wenn er nie belastet wurde. */
export function readyAt(muscle: MuscleId, loads: Map<MuscleId, Date>, settings: RecoverySettings): Date | undefined {
  const last = loads.get(muscle)
  if (!last) return undefined
  return new Date(last.getTime() + (recoveryHours(muscle, settings) - RECOVERY_TOLERANCE_HOURS) * HOUR_MS)
}

export interface Blocked {
  muscle: MuscleId
  readyAt: Date
}

/** Erholungszeit aus einer anderen Quelle als Kraft-Sätzen: Sport-Einheit (Pole, Tanzen) oder gemeldeter Muskelkater. */
export interface MuscleBlock {
  muscle: MuscleId
  from: Date
  until: Date
  /** woher: Name der Sportart oder „Muskelkater" */
  cause: string
}

/** Hauptmuskeln der Übung, die zum Zeitpunkt `at` noch nicht erholt sind. */
export function blockedMuscles(exercise: Exercise, loads: Map<MuscleId, Date>, settings: RecoverySettings, at: Date, blocks: MuscleBlock[] = []): Blocked[] {
  const blocked: Blocked[] = []
  for (const muscle of exercise.primaryMuscles) {
    let ready = readyAt(muscle, loads, settings)
    // Sport und Muskelkater: gilt nur, wenn die Belastung vor dem Zeitpunkt liegt (kommende Kurse sperren nichts davor)
    for (const b of blocks) if (b.muscle === muscle && b.from <= at && (!ready || b.until > ready)) ready = b.until
    if (ready && ready > at) blocked.push({ muscle, readyAt: ready })
  }
  return blocked
}
