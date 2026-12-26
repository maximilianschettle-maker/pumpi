import type { Assist, Exercise, SetLog, TemplateExercise } from '../types.ts'

/** Schrittweite der +/- Tasten beim Gewicht. */
export function weightStep(ex: Pick<Exercise, 'equipment'>): number {
  return ex.equipment === 'barbell' || ex.equipment === 'machine' || ex.equipment === 'cable' ? 2.5 : 1
}

/** Steigerung, wenn das obere Ende des Wdh-Bereichs erreicht ist (SPEC.md Abschnitt 6). */
export function weightIncrement(ex: Pick<Exercise, 'equipment' | 'type'>): number {
  if (ex.equipment === 'vest' || ex.equipment === 'bodyweight' || ex.equipment === 'band') return 1
  if (ex.equipment === 'dumbbell' || ex.type === 'isolation') return 2
  return 2.5
}

export function formatKg(kg: number): string {
  return (Math.round(kg * 100) / 100).toString().replace('.', ',')
}

/**
 * Sätze der letzten Einheit, in der diese Übung geloggt wurde, sortiert nach Satznummer.
 * `logs` = alle Logs der Übung. Die laufende Einheit und Deload-Sätze zählen nicht.
 */
export function lastPerformance(logs: SetLog[], exerciseId: string, excludeSessionId?: string): SetLog[] {
  let latest: SetLog | undefined
  for (const l of logs) {
    if (l.exerciseId !== exerciseId || l.sessionId === excludeSessionId || l.isDeload || l.estimated) continue
    if (!latest || l.loggedAt > latest.loggedAt) latest = l
  }
  if (!latest) return []
  const sessionId = latest.sessionId
  return logs
    .filter((l) => l.exerciseId === exerciseId && l.sessionId === sessionId)
    .sort((a, b) => a.setNumber - b.setNumber)
}

export interface HistoryEntry {
  sessionId: string
  /** Zeitpunkt des ersten Satzes */
  date: string
  sets: SetLog[]
}

/** Einheiten, in denen die Übung geloggt wurde, neueste zuerst. */
export function exerciseHistory(logs: SetLog[], exerciseId: string): HistoryEntry[] {
  const bySession = new Map<string, SetLog[]>()
  for (const l of logs) {
    if (l.exerciseId !== exerciseId) continue
    const list = bySession.get(l.sessionId)
    if (list) list.push(l)
    else bySession.set(l.sessionId, [l])
  }
  return [...bySession.entries()]
    .map(([sessionId, sets]) => {
      sets.sort((a, b) => a.setNumber - b.setNumber)
      return { sessionId, sets, date: sets.reduce((d, l) => (l.loggedAt < d ? l.loggedAt : d), sets[0].loggedAt) }
    })
    .sort((a, b) => (a.date < b.date ? 1 : -1))
}

/** Übungen, bei denen ein Band helfen kann: Die Hilfe wird je Satz mitgeschrieben, damit der Fortschritt sichtbar bleibt. */
export const ASSISTABLE: ReadonlySet<string> = new Set(['klimmzuege-obergriff', 'klimmzuege-weste', 'chin-ups-untergriff', 'dips-barren', 'cali-dips-barren', 'cali-archer-klimmzuege', 'cali-klimmzuege-hoch', 'cali-muscle-up'])

export const ASSIST_CHOICES: readonly Assist[] = [3, 2, 1]
export const ASSIST_LABEL: Record<Assist, string> = { 1: 'Leichtes Band', 2: 'Mittleres Band', 3: 'Starkes Band' }

/**
 * Wie schwer ein Satz war, nur zum Vergleichen: Zusatzgewicht zählt nach oben, Hilfe durch ein Band nach unten.
 * Reihenfolge: starkes Band < mittleres < leichtes < ohne Hilfe < mit Zusatzgewicht.
 */
export function effectiveLoad(l: Pick<SetLog, 'weightKg' | 'assist'>): number {
  return l.weightKg - (l.assist ?? 0) * 1000
}

/** Bestleistung: schwerster Satz (weniger Band-Hilfe zählt als schwerer), bei gleicher Last der mit den meisten Wiederholungen. Deload zählt nicht. */
export function bestSet(logs: SetLog[], exerciseId: string): SetLog | undefined {
  let best: SetLog | undefined
  for (const l of logs) {
    if (l.exerciseId !== exerciseId || l.isDeload) continue
    if (!best || effectiveLoad(l) > effectiveLoad(best) || (effectiveLoad(l) === effectiveLoad(best) && l.reps > best.reps)) best = l
  }
  return best
}

export interface SetValues {
  weightKg: number
  reps: number
  /** Band-Hilfe, nur bei Übungen aus `ASSISTABLE` */
  assist?: Assist
}

/** Band-Hilfe für den nächsten Satz: wie beim vorherigen Satz heute, sonst wie beim letzten Mal. */
export function assistDefault(last: SetLog[], today: SetLog[]): Assist | undefined {
  if (today.length > 0) return [...today].sort((a, b) => b.setNumber - a.setNumber)[0].assist
  return last[last.length - 1]?.assist
}

/**
 * Vorausfüllung für einen Satz: Wiederholungen vom letzten Mal (gleicher Satz), Gewicht vom
 * vorherigen Satz heute, sonst vom letzten Mal. Ohne Historie: 0 kg und das untere Ende des Bereichs.
 */
export function prefill(
  te: Pick<TemplateExercise, 'repMin'>,
  last: SetLog[],
  today: SetLog[],
  setNumber: number,
): SetValues {
  const lastSame = last.find((l) => l.setNumber === setNumber) ?? last[last.length - 1]
  const todayPrev = today.filter((l) => l.setNumber < setNumber).sort((a, b) => b.setNumber - a.setNumber)[0]
  return {
    weightKg: todayPrev?.weightKg ?? lastSame?.weightKg ?? 0,
    reps: lastSame?.reps ?? todayPrev?.reps ?? te.repMin,
  }
}

/** Mehr Gewicht oder weniger Band-Hilfe als beim Mal davor, oder bei gleicher Last mehr Wiederholungen insgesamt. */
export function improved(current: SetLog[], previous: SetLog[]): boolean {
  const top = (sets: SetLog[]) => Math.max(...sets.map(effectiveLoad))
  const total = (sets: SetLog[]) => sets.reduce((sum, l) => sum + l.reps, 0)
  if (top(current) !== top(previous)) return top(current) > top(previous)
  return total(current) > total(previous)
}

export const PLATEAU_SESSIONS = 3

/**
 * Plateau: die letzten 3 Einheiten brachten jeweils weder mehr Gewicht noch mehr Wiederholungen
 * als die Einheit davor (SPEC.md Abschnitt 6). `history` neueste zuerst; Deload-Einheiten zählen nicht.
 */
export function isPlateau(history: HistoryEntry[]): boolean {
  const real = history.filter((h) => h.sets.length > 0 && !h.sets.some((l) => l.isDeload || l.estimated))
  if (real.length <= PLATEAU_SESSIONS) return false
  for (let i = 0; i < PLATEAU_SESSIONS; i++) {
    if (improved(real[i].sets, real[i + 1].sets)) return false
  }
  return true
}

export const PLATEAU_TEXT = 'Plateau: seit 3 Einheiten keine Steigerung. Ideen: Wdh-Bereich wechseln, Übung tauschen oder eine leichte Woche.'

/** Ziel-Hinweis in der Deload-Woche. */
export function deloadHint(mode: 'oneSet' | 'halfWeight', last: SetLog[]): string {
  const weight = last.length ? Math.max(...last.map((l) => l.weightKg)) : 0
  if (mode === 'halfWeight') return 'Deload: halbes Gewicht, locker bleiben'
  return weight > 0 ? `Deload: 1 Satz mit ${formatKg(weight)} kg, 2–3 Wdh vor dem Limit aufhören` : 'Deload: 1 Satz, 2–3 Wdh vor dem Limit aufhören'
}

export type HintKind = 'first' | 'increase' | 'reps' | 'amrap'

export interface Hint {
  kind: HintKind
  text: string
}

/** Ziel-Hinweis neben der Übung, z. B. „Letztes Mal 80 kg × 8/7 → heute 8/8 anpeilen". */
export function hint(
  te: Pick<TemplateExercise, 'sets' | 'repMin' | 'repMax' | 'amrap'>,
  ex: Pick<Exercise, 'equipment' | 'type' | 'unit'>,
  last: SetLog[],
): Hint {
  const unit = ex.unit === 'seconds' ? 'Sek.' : 'Wdh'
  if (last.length === 0) {
    return {
      kind: 'first',
      text: te.amrap
        ? 'Erstes Mal: so viele saubere Wiederholungen wie möglich'
        : `Erstes Mal: Gewicht wählen, mit dem ${te.repMin}–${te.repMax} ${unit} sauber gehen`,
    }
  }
  const reps = last.map((l) => l.reps)
  const weight = Math.max(...last.map((l) => l.weightKg))
  const sameWeight = last.every((l) => l.weightKg === weight)
  // Band-Hilfe vom letzten Mal: die schwächste Hilfe, die dabei war
  const band = last.every((l) => l.assist) ? (Math.min(...last.map((l) => l.assist!)) as Assist) : undefined
  const lastText =
    (sameWeight ? `${weight > 0 ? `${formatKg(weight)} kg × ` : ''}${reps.join('/')}` : last.map((l) => `${formatKg(l.weightKg)}×${l.reps}`).join(', ')) +
    (band ? ` (${ASSIST_LABEL[band]})` : '')

  if (te.amrap) {
    const sum = reps.reduce((a, b) => a + b, 0)
    return { kind: 'amrap', text: `Letztes Mal ${lastText} → heute mehr als ${sum} ${unit} gesamt` }
  }

  // Double Progression: alle geplanten Sätze am oberen Ende → Gewicht steigern
  if (band && last.length >= te.sets && reps.every((r) => r >= te.repMax)) {
    const next = { 3: 'mit mittlerem Band', 2: 'mit leichtem Band', 1: 'ohne Band' }[band]
    return { kind: 'increase', text: `Letztes Mal ${lastText} → heute ${next} versuchen, Ziel ${te.repMin}+ ${unit}` }
  }
  if (last.length >= te.sets && reps.every((r) => r >= te.repMax)) {
    const next = weight + weightIncrement(ex)
    return {
      kind: 'increase',
      text: `Letztes Mal ${lastText} → heute steigern auf ${formatKg(next)} kg, Ziel ${te.repMin}+ ${unit}`,
    }
  }

  // Sonst: den schwächsten Satz um eine Wiederholung anheben
  const target = [...reps]
  while (target.length < te.sets) target.push(Math.min(...reps))
  const min = Math.min(...target)
  const i = target.indexOf(min)
  target[i] = Math.min(te.repMax, min + 1)
  return { kind: 'reps', text: `Letztes Mal ${lastText} → heute ${target.join('/')} anpeilen` }
}
