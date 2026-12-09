import type { Session, Settings, TemplateExercise } from '../types.ts'
import { addDays } from './time.ts'

export const DELOAD_DAYS = 7

type DeloadSettings = Pick<Settings, 'deloadUntil' | 'deloadForBlock' | 'blockLengthSessions'>

/** Läuft gerade eine Deload-Woche? */
export function deloadActive(settings: Pick<Settings, 'deloadUntil'> | undefined, now: Date): boolean {
  return !!settings?.deloadUntil && now.toISOString() < settings.deloadUntil
}

/** Für den Block zählen nur beendete Krafttrainings außerhalb der Deload-Woche, keine Einheiten wie Pole oder Tanzen. */
export function countsForBlock(s: Pick<Session, 'status' | 'isDeload' | 'activity'>): boolean {
  return s.status === 'completed' && !s.isDeload && !s.activity
}

/**
 * Nach dem Training, das einen Block voll macht, beginnt die Deload-Woche: einmal je Block.
 * `blockSessions` = beendete Trainings ohne Deload, das gerade beendete mitgezählt.
 */
export function deloadAfterFinish(blockSessions: number, settings: DeloadSettings, now: Date): Pick<Settings, 'deloadUntil' | 'deloadForBlock'> | undefined {
  const length = Math.max(1, settings.blockLengthSessions)
  const finished = Math.floor(blockSessions / length)
  if (blockSessions % length !== 0 || finished <= (settings.deloadForBlock ?? 0)) return undefined
  return { deloadUntil: addDays(now, DELOAD_DAYS).toISOString(), deloadForBlock: finished }
}

/** Deload „1 Satz": jede Übung nur einmal, das Gewicht bleibt. Bei „halbes Gewicht" bleiben die Sätze. */
export function deloadExercises<T extends TemplateExercise>(list: T[], mode: Settings['deloadMode']): T[] {
  return mode === 'oneSet' ? list.map((te) => ({ ...te, sets: 1 })) : list
}

/** Gewicht für den Deload: bei „halbes Gewicht" die Hälfte, auf die Schrittweite gerundet. */
export function deloadWeight(weightKg: number, mode: Settings['deloadMode'], step: number): number {
  if (mode !== 'halfWeight' || weightKg <= 0) return weightKg
  return Math.max(step, Math.round(weightKg / 2 / step) * step)
}
