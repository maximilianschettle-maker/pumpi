import type { Exercise, SetLog, TemplateExercise } from '../types.ts'

/** Schrittweite der +/- Tasten beim Gewicht. */
export function weightStep(ex: Pick<Exercise, 'equipment'>): number {
  return ex.equipment === 'barbell' || ex.equipment === 'machine' || ex.equipment === 'cable' ? 2.5 : 1
}

/** Steigerung, wenn das obere Ende des Wdh-Bereichs erreicht ist (SPEC.md Abschnitt 6). */
export function weightIncrement(ex: Pick<Exercise, 'equipment' | 'type'>): number {
  if (ex.equipment === 'vest' || ex.equipment === 'bodyweight') return 1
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
    if (l.exerciseId !== exerciseId || l.sessionId === excludeSessionId || l.isDeload) continue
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

/** Bestleistung: schwerster Satz, bei gleichem Gewicht der mit den meisten Wiederholungen. Deload zählt nicht. */
export function bestSet(logs: SetLog[], exerciseId: string): SetLog | undefined {
  let best: SetLog | undefined
  for (const l of logs) {
    if (l.exerciseId !== exerciseId || l.isDeload) continue
    if (!best || l.weightKg > best.weightKg || (l.weightKg === best.weightKg && l.reps > best.reps)) best = l
  }
  return best
}

export interface SetValues {
  weightKg: number
  reps: number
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
  const lastText = sameWeight
    ? `${weight > 0 ? `${formatKg(weight)} kg × ` : ''}${reps.join('/')}`
    : last.map((l) => `${formatKg(l.weightKg)}×${l.reps}`).join(', ')

  if (te.amrap) {
    const sum = reps.reduce((a, b) => a + b, 0)
    return { kind: 'amrap', text: `Letztes Mal ${lastText} → heute mehr als ${sum} ${unit} gesamt` }
  }

  // Double Progression: alle geplanten Sätze am oberen Ende → Gewicht steigern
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
