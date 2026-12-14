import type { Exercise, Session, SetLog, VolumeTarget } from '../types.ts'
import { formatKg, improved, lastPerformance } from './progression.ts'
import { MAX_REPS_FOR_1RM, epley } from './stats.ts'
import { countVolume, type VolumeItem } from './volume.ts'

export type Trend = 'first' | 'up' | 'same' | 'down'

export interface ExerciseReview {
  exerciseId: string
  trend: Trend
  /** Vergleich mit dem letzten Mal in Worten, z. B. „+2,5 kg beim schwersten Satz" */
  text: string
  /** neue Bestleistung gegenüber allen Einheiten davor */
  record: boolean
}

export interface SessionReview {
  /** false bei Deload und nachgetragenen Trainings: dort gibt es nichts zu vergleichen */
  comparable: boolean
  exercises: ExerciseReview[]
  up: number
  same: number
  down: number
  first: number
  records: number
  /** bewegtes Gewicht in kg (Gewicht × Wiederholungen) */
  volumeKg: number
  /** Sätze je Zielgruppe, die dieses Training gebracht hat */
  added: Record<string, number>
}

/** Bewegtes Gewicht: Gewicht × Wiederholungen über alle Sätze. Sätze ohne Gewicht zählen nicht. */
export function tonnage(logs: SetLog[]): number {
  return Math.round(logs.reduce((sum, l) => sum + l.weightKg * l.reps, 0))
}

const real = (l: SetLog) => !l.isDeload && !l.estimated

function isRecord(current: SetLog[], earlier: SetLog[]): boolean {
  if (earlier.length === 0) return false
  const weighted = current.some((l) => l.weightKg > 0) || earlier.some((l) => l.weightKg > 0)
  if (!weighted) return Math.max(...current.map((l) => l.reps)) > Math.max(...earlier.map((l) => l.reps))
  const top = (sets: SetLog[]) => Math.max(...sets.map((l) => l.weightKg))
  const est = (sets: SetLog[]) => Math.max(0, ...sets.filter((l) => l.weightKg > 0 && l.reps <= MAX_REPS_FOR_1RM).map((l) => epley(l.weightKg, l.reps)))
  return top(current) > top(earlier) || est(current) > est(earlier) + 0.01
}

function compareText(current: SetLog[], previous: SetLog[], unit: string): string {
  const top = (sets: SetLog[]) => Math.max(...sets.map((l) => l.weightKg))
  const total = (sets: SetLog[]) => sets.reduce((sum, l) => sum + l.reps, 0)
  const sign = (n: number) => (n > 0 ? '+' : '−')
  const dKg = top(current) - top(previous)
  if (dKg !== 0) return `${sign(dKg)}${formatKg(Math.abs(dKg))} kg beim schwersten Satz`
  const dReps = total(current) - total(previous)
  if (dReps !== 0) return `${sign(dReps)}${Math.abs(dReps)} ${unit} ${top(current) > 0 ? 'bei gleichem Gewicht' : 'insgesamt'}`
  return 'wie beim letzten Mal'
}

/**
 * Resümee eines Trainings: je Übung der Vergleich mit dem letzten Mal, Bestleistungen, bewegtes
 * Gewicht und die Sätze je Zielgruppe. `logs` = Sätze dieses Trainings, `history` = alle Sätze
 * derselben Übungen (auch aus anderen Trainings).
 */
export function reviewSession(
  session: Pick<Session, 'id' | 'startedAt' | 'isDeload' | 'backfilled' | 'plannedExercises'>,
  logs: SetLog[],
  history: SetLog[],
  exercises: Map<string, Exercise>,
  targets: VolumeTarget[],
): SessionReview {
  const comparable = !session.isDeload && !session.backfilled
  const items: VolumeItem[] = []
  for (const l of logs) {
    const exercise = exercises.get(l.exerciseId)
    if (exercise && !l.isDeload) items.push({ exercise, sets: 1 })
  }
  const review: SessionReview = { comparable, exercises: [], up: 0, same: 0, down: 0, first: 0, records: 0, volumeKg: tonnage(logs), added: countVolume(items, targets).groups }
  if (!comparable) return review

  const earlier = history.filter((l) => l.sessionId !== session.id && l.loggedAt < session.startedAt && real(l))
  const order = [...new Set([...session.plannedExercises.map((p) => p.exerciseId), ...logs.map((l) => l.exerciseId)])]
  for (const exerciseId of order) {
    const current = logs.filter((l) => l.exerciseId === exerciseId).sort((a, b) => a.setNumber - b.setNumber)
    if (current.length === 0) continue
    const previous = lastPerformance(earlier, exerciseId)
    const unit = exercises.get(exerciseId)?.unit === 'seconds' ? 'Sek.' : 'Wdh'
    let entry: ExerciseReview
    if (previous.length === 0) {
      entry = { exerciseId, trend: 'first', text: 'zum ersten Mal geloggt', record: false }
    } else {
      const trend: Trend = improved(current, previous) ? 'up' : improved(previous, current) ? 'down' : 'same'
      entry = { exerciseId, trend, text: compareText(current, previous, unit), record: isRecord(current, earlier.filter((l) => l.exerciseId === exerciseId)) }
    }
    review.exercises.push(entry)
    review[entry.trend]++
    if (entry.record) review.records++
  }
  return review
}

/** Ein Satz, der das Training zusammenfasst. */
export function reviewHeadline(r: SessionReview): string {
  if (!r.comparable) return 'Ohne Vergleich: Deload-Sätze und nachgetragene Trainings zählen nicht für die Progression.'
  const compared = r.up + r.same + r.down
  const records = r.records > 0 ? ` ${r.records === 1 ? 'Eine neue Bestleistung' : `${r.records} neue Bestleistungen`}.` : ''
  if (compared === 0) return r.first > 0 ? 'Alles zum ersten Mal geloggt: Ab dem nächsten Mal siehst du hier den Vergleich.' : 'Keine Sätze geloggt.'
  if (r.up > 0) return `Bei ${r.up} von ${compared} ${compared === 1 ? 'Übung' : 'Übungen'} hast du dich gesteigert.${records}`
  if (r.down === 0) return `Leistung gehalten: alle ${compared} ${compared === 1 ? 'Übung' : 'Übungen'} wie beim letzten Mal.${records}`
  return `Heute keine Steigerung, bei ${r.down} von ${compared} ${compared === 1 ? 'Übung' : 'Übungen'} war es weniger als beim letzten Mal. Das kommt vor: Schlaf, Stress und Reihenfolge spielen mit.${records}`
}
