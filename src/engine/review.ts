import type { BodyWeight, Exercise, Session, SetLog, VolumeTarget } from '../types.ts'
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
  /** bewegtes Gewicht in kg (Gewicht × Wiederholungen), mit dem Anteil des Körpergewichts, wo man es selbst bewegt */
  volumeKg: number
  /** davon Körpergewicht; 0 ohne eingetragenes Körpergewicht oder ohne passende Übung */
  bodyKg: number
  /** Sätze je Zielgruppe, die dieses Training gebracht hat */
  added: Record<string, number>
}

/**
 * Anteil des Körpergewichts, den man bei einer Übung selbst bewegt (0 = zählt nicht), der Reihe nach geprüft.
 * Die Zahl dient der Motivation, nicht der Messung. Belegt sind nur die Liegestütze: 0,64 normal, 0,70 mit erhöhten
 * Füßen, gemessen auf der Kraftmessplatte (Ebben u. a., „Kinetic Analysis of Several Variations of Push-Ups",
 * https://ojs.ub.uni-konstanz.de/cpa/article/view/4457). Wo der ganze Körper hängt oder auf den Händen steht, ist es 1.
 * Alles andere ist geschätzt (auf Wunsch am 29.12.2026, ohne Quelle): grob der Teil des Körpers, der sich hebt.
 */
const BODY_SHARE: [RegExp, number][] = [
  [/scapula|raises-baeuchlings|snow-angels|superman|cross-pullouts/, 0], // nur Schultern oder Arme bewegen sich
  [/klimmzu[eg]|chin-ups|muscle-up|^dips-barren|^cali-dips|handstand-liegestuetze|skin-the-cat|lsit-hs|strl-/, 1],
  [/wadenheben/, 1], // der ganze Körper hebt sich
  [/squat|step-ups/, 0.88], // geschätzt: Körper ohne Unterschenkel und Füße
  [/dips-zwischen-stuehlen/, 0.8], // geschätzt: die Füße tragen etwas mit
  [/dragon-flag/, 0.8], // geschätzt
  [/pike-push-ups.*erhoeht/, 0.8], // geschätzt
  [/pike-push-ups|wall-walks/, 0.7], // geschätzt
  [/liegestuetze-fuesse-erhoeht/, 0.7],
  [/liegestuetz|dive-bomber/, 0.64],
  [/rudern-unter-dem-tisch|nordic|kreuzheben-weste/, 0.6], // geschätzt
  [/bankdips|hip-thrust|hyperextensions$|ab-wheel|trizeps-extensions-am-tisch/, 0.5], // geschätzt
  [/handtuch|hamstring-slides/, 0.4], // geschätzt: zurückgelehnt an der Tür, Becken angehoben
  [/leg-raises|beinheben|reverse-hyperextensions/, 0.3], // geschätzt: nur die Beine
]

export function bodyShare(ex: Pick<Exercise, 'id' | 'equipment' | 'unit' | 'flex'> | undefined): number {
  if (!ex || ex.flex || ex.unit === 'seconds' || (ex.equipment !== 'bodyweight' && ex.equipment !== 'vest')) return 0
  return BODY_SHARE.find(([test]) => test.test(ex.id))?.[1] ?? 0
}

/** Körpergewicht an einem Tag: der letzte Eintrag bis dahin, sonst der erste danach. `weights` nach Datum sortiert. */
export function bodyKgAt(weights: Pick<BodyWeight, 'date' | 'kg'>[], iso: string): number | undefined {
  const day = iso.slice(0, 10)
  let found: number | undefined
  for (const w of weights) {
    if (w.date.slice(0, 10) > day) break
    found = w.kg
  }
  return found ?? weights[0]?.kg
}

export interface BodyContext {
  exercises: Map<string, Pick<Exercise, 'id' | 'equipment' | 'unit' | 'flex'>>
  /** Körpergewichte, nach Datum sortiert */
  weights: Pick<BodyWeight, 'date' | 'kg'>[]
}

/** Körpergewicht, das die Sätze mitbewegt haben: Anteil × Körpergewicht des Tages × Wiederholungen. */
export function bodyTonnage(logs: SetLog[], body: BodyContext | undefined): number {
  if (!body || body.weights.length === 0) return 0
  return Math.round(
    logs.reduce((sum, l) => {
      const share = bodyShare(body.exercises.get(l.exerciseId))
      return share > 0 ? sum + share * (bodyKgAt(body.weights, l.loggedAt) ?? 0) * l.reps : sum
    }, 0),
  )
}

/**
 * Bewegtes Gewicht: Gewicht × Wiederholungen über alle Sätze. Mit `body` kommt bei Übungen, in denen man das eigene
 * Körpergewicht bewegt, dessen Anteil dazu (`bodyShare`); das eingetragene Gewicht ist dort der Zusatz.
 */
export function tonnage(logs: SetLog[], body?: BodyContext): number {
  return Math.round(logs.reduce((sum, l) => sum + l.weightKg * l.reps, 0)) + bodyTonnage(logs, body)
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
  weights: Pick<BodyWeight, 'date' | 'kg'>[] = [],
): SessionReview {
  const comparable = !session.isDeload && !session.backfilled
  const items: VolumeItem[] = []
  for (const l of logs) {
    const exercise = exercises.get(l.exerciseId)
    if (exercise && !l.isDeload) items.push({ exercise, sets: 1 })
  }
  const review: SessionReview = { comparable, exercises: [], up: 0, same: 0, down: 0, first: 0, records: 0, volumeKg: tonnage(logs, { exercises, weights }), bodyKg: bodyTonnage(logs, { exercises, weights }), added: countVolume(items, targets).groups }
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
