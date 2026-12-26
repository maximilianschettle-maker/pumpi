import type { Exercise, MuscleId, SetLog, Settings } from '../types.ts'
import { HOUR_MS } from './time.ts'

/** Große Beinmuskeln: längere Erholung und Vorrang an Gym-Terminen. Waden zählen nicht dazu. */
export const LEG_MUSCLES: readonly MuscleId[] = ['quads', 'hamstrings', 'glutes', 'adduktoren']

/** Mi 07:00 → Fr 06:55 soll noch als 48 Stunden gelten. */
export const RECOVERY_TOLERANCE_HOURS = 2

/** Ab dieser Belastung (1–5) braucht eine Flexibility-Übung Erholung wie ein Kraftsatz. */
export const FLEX_RECOVERY_LOAD = 3

/**
 * Bis zu so vielen Sätzen als Hauptmuskel (gewichtet nach RIR, siehe `setFatigue`) gilt ein Muskel am selben Tag noch nicht als belastet:
 * Nach einem kurzen Workout darf ein zweites ihn noch einmal trainieren. Ab dem nächsten Tag zählt die normale Erholung.
 */
export const LIGHT_SETS_SAME_DAY = 3

/**
 * Wie stark ein Satz für diese Regel zählt: Ermüdung hängt vor allem davon ab, wie nah der Satz am Muskelversagen war.
 * Mit 3 oder mehr Wiederholungen in Reserve zählt er halb, sonst ganz; ohne RIR-Angabe vorsichtshalber ganz. Faustregel.
 */
export function setFatigue(l: Pick<SetLog, 'rir'>): number {
  return l.rir !== undefined && l.rir >= 3 ? 0.5 : 1
}

type RecoverySettings = Pick<Settings, 'legRecoveryHours' | 'upperRecoveryHours'>

export function recoveryHours(muscle: MuscleId, settings: RecoverySettings): number {
  return LEG_MUSCLES.includes(muscle) ? settings.legRecoveryHours : settings.upperRecoveryHours
}

/**
 * Letzte harte Belastung je Muskel. Nur Hauptmuskeln zählen: würden auch Nebenmuskeln
 * blockieren, wäre der Oberkörper praktisch dauernd gesperrt.
 */
export function lastLoads(logs: SetLog[], exerciseById: Map<string, Exercise>, upTo: Date, opts: { lightSameDay?: boolean } = {}): Map<MuscleId, Date> {
  const loads = new Map<MuscleId, Date>()
  const limit = upTo.toISOString()
  // Flexibility-Übungen: nur was körperlich fordert, braucht Erholung (Belastung ab 3 von 5); ein leicht empfundener Satz nicht
  const counts = (l: SetLog, ex: Exercise) => !(ex.flex && (ex.flex.load < FLEX_RECOVERY_LOAD || l.feel === 1))
  // Für ein zweites Workout am selben Tag: Sätze von heute je Hauptmuskel
  const today = opts.lightSameDay ? upTo.toDateString() : undefined
  const setsToday = new Map<MuscleId, number>()
  if (today) {
    for (const l of logs) {
      if (l.isDeload || l.loggedAt > limit || new Date(l.loggedAt).toDateString() !== today) continue
      const ex = exerciseById.get(l.exerciseId)
      if (!ex || !counts(l, ex)) continue
      for (const m of ex.primaryMuscles) setsToday.set(m, (setsToday.get(m) ?? 0) + setFatigue(l))
    }
  }
  for (const l of logs) {
    if (l.isDeload || l.loggedAt > limit) continue
    const ex = exerciseById.get(l.exerciseId)
    if (!ex) continue
    if (!counts(l, ex)) continue
    const at = new Date(l.loggedAt)
    const sameDay = !!today && at.toDateString() === today
    for (const m of ex.primaryMuscles) {
      // nur kurz angetippt: der Muskel hat heute noch Kraft für ein zweites Workout
      if (sameDay && (setsToday.get(m) ?? 0) <= LIGHT_SETS_SAME_DAY) continue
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
