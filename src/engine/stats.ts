import type { Daypart, Exercise, Location, MuscleId, Session, SetLog, SkipEvent, SkipReason, Slot, VolumeTarget } from '../types.ts'
import { dayRanks, slotStatus } from './planner.ts'
import { exerciseHistory } from './progression.ts'
import { addDays, dayKey, daypartOf, isoWeekday, startOfDay, weekStartOf } from './time.ts'
import { loggedVolume, type VolumeCount } from './volume.ts'

/** Geschätztes Maximum für eine Wiederholung nach Epley. */
export function epley(weightKg: number, reps: number): number {
  return reps <= 1 ? weightKg : weightKg * (1 + reps / 30)
}

/** Über 12 Wiederholungen und ohne Gewicht taugt die 1RM-Schätzung nichts. */
export const MAX_REPS_FOR_1RM = 12

export interface ProgressPoint {
  date: string
  /** schwerster Satz der Einheit, bei Gleichstand der mit den meisten Wiederholungen */
  weightKg: number
  reps: number
  totalReps: number
  /** bester Schätzwert der Einheit; fehlt, wenn kein Satz dafür taugt */
  est1RM?: number
  /** neue Bestleistung gegenüber allen Einheiten davor */
  isPR: boolean
}

export interface Progress {
  /** 'weight': Gewicht und 1RM zeigen; 'reps': nur Wiederholungen (Körpergewicht ohne Zusatz) */
  mode: 'weight' | 'reps'
  /** älteste zuerst */
  points: ProgressPoint[]
}

/** Verlauf einer Übung über die Einheiten. Deload-Einheiten fehlen. */
export function progression(logs: SetLog[], exerciseId: string): Progress {
  const sessions = exerciseHistory(logs, exerciseId)
    .filter((h) => !h.sets.some((l) => l.isDeload || l.estimated))
    .reverse()
  const mode = sessions.some((h) => h.sets.some((l) => l.weightKg > 0)) ? 'weight' : 'reps'
  // Bestleistung: schwerer als je zuvor, höhere 1RM-Schätzung oder (ohne Gewicht) mehr Wiederholungen
  const best = { weight: 0, est: 0, reps: 0 }
  let first = true
  const points = sessions.map((h): ProgressPoint => {
    const top = h.sets.reduce((a, l) => (l.weightKg > a.weightKg || (l.weightKg === a.weightKg && l.reps > a.reps) ? l : a))
    const totalReps = h.sets.reduce((sum, l) => sum + l.reps, 0)
    const usable = h.sets.filter((l) => l.weightKg > 0 && l.reps <= MAX_REPS_FOR_1RM)
    const est1RM = usable.length ? Math.round(Math.max(...usable.map((l) => epley(l.weightKg, l.reps))) * 10) / 10 : undefined
    const isPR = !first && (mode === 'reps' ? totalReps > best.reps : top.weightKg > best.weight || (est1RM ?? 0) > best.est)
    first = false
    best.weight = Math.max(best.weight, top.weightKg)
    best.est = Math.max(best.est, est1RM ?? 0)
    best.reps = Math.max(best.reps, totalReps)
    return { date: h.date, weightKg: top.weightKg, reps: top.reps, totalReps, est1RM, isPR }
  })
  return { mode, points }
}

export interface WeekVolume {
  weekStart: Date
  volume: VolumeCount
  /** Trainings mit mindestens einem Satz */
  sessions: number
}

/** Sätze je Kalenderwoche, älteste zuerst, die laufende Woche am Ende. */
export function weeklyVolume(logs: SetLog[], exercises: Map<string, Exercise>, targets: VolumeTarget[], now: Date, weeks: number): WeekVolume[] {
  const thisWeek = weekStartOf(now)
  return Array.from({ length: weeks }, (_, i) => {
    const weekStart = addDays(thisWeek, -7 * (weeks - 1 - i))
    const end = new Date(addDays(weekStart, 7).getTime() - 1)
    const a = weekStart.toISOString()
    const b = end.toISOString()
    const inWeek = logs.filter((l) => l.loggedAt >= a && l.loggedAt <= b)
    return { weekStart, volume: loggedVolume(inWeek, exercises, targets, weekStart, end), sessions: new Set(inWeek.map((l) => l.sessionId)).size }
  })
}

/** Durchschnittliche Sätze pro Woche je Muskel im Zeitraum [from, now]. */
export function averageMuscleLoad(logs: SetLog[], exercises: Map<string, Exercise>, from: Date, now: Date): Partial<Record<MuscleId, number>> {
  const weeks = Math.max(1, (startOfDay(addDays(now, 1)).getTime() - startOfDay(from).getTime()) / (7 * 86_400_000))
  const total = loggedVolume(logs, exercises, [], from, now).muscles
  const out: Partial<Record<MuscleId, number>> = {}
  for (const [m, sets] of Object.entries(total) as [MuscleId, number][]) out[m] = sets / weeks
  return out
}

export interface AdherenceWeek {
  weekStart: Date
  /** Termine der Woche bis einschließlich heute */
  planned: number
  /** Trainingstage */
  done: number
}

export interface Adherence {
  /** älteste zuerst, die laufende Woche am Ende; nur Wochen mit Terminen oder Trainings */
  weeks: AdherenceWeek[]
  /** Anteil eingehaltener Termine, 0–1; undefined ohne Termine im Zeitraum */
  quote4?: number
  quote12?: number
  /** Wochen in Folge mit mindestens 4 Trainingstagen; die laufende zählt, sobald sie 4 hat */
  streak: number
}

export const STREAK_SESSIONS = 4

export function adherence(slots: Pick<Slot, 'start'>[], sessions: Pick<Session, 'startedAt' | 'status'>[], now: Date, weeks = 12): Adherence {
  const thisWeek = weekStartOf(now)
  const today = dayKey(now)
  const days = new Set(sessions.filter((s) => s.status !== 'running').map((s) => dayKey(new Date(s.startedAt))))
  const all: AdherenceWeek[] = Array.from({ length: weeks }, (_, i) => {
    const weekStart = addDays(thisWeek, -7 * (weeks - 1 - i))
    const keys = Array.from({ length: 7 }, (_, d) => dayKey(addDays(weekStart, d)))
    return {
      weekStart,
      planned: slots.filter((s) => { const k = dayKey(new Date(s.start)); return keys.includes(k) && k <= today }).length,
      done: keys.filter((k) => days.has(k)).length,
    }
  })
  const quote = (n: number) => {
    const part = all.slice(-n).filter((w) => w.planned > 0)
    const planned = part.reduce((sum, w) => sum + w.planned, 0)
    return planned ? part.reduce((sum, w) => sum + Math.min(w.done, w.planned), 0) / planned : undefined
  }
  let streak = 0
  for (let i = all.length - 1; i >= 0; i--) {
    if (all[i].done >= STREAK_SESSIONS) streak++
    else if (i < all.length - 1) break // die laufende Woche darf noch unvollständig sein
  }
  const first = all.findIndex((w) => w.planned > 0 || w.done > 0)
  return { weeks: first < 0 ? [] : all.slice(first), quote4: quote(4), quote12: quote(12), streak }
}

export interface Count<T> {
  key: T
  count: number
  /** Gelegenheiten (Termine); fehlt, wo es keine Grundgesamtheit gibt */
  total?: number
}

export interface SkipAnalysis {
  /** ausgefallene Termine und Auslass-Einträge ohne Termin */
  failed: number
  /** vergangene Termine insgesamt */
  total: number
  bySlot: Count<{ weekday: number; daypart: Daypart; location: Location }>[]
  byLocation: Count<Location>[]
  byReason: Count<SkipReason>[]
  byTemplate: Count<string>[]
  /** Klartext-Fazit */
  summary: string
}

const WEEKDAY = ['', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']
const REASON: Record<SkipReason, string> = { zeit: 'Zeit', muede: 'Müde', krank: 'Krank', arbeit: 'Arbeit', unterwegs: 'Unterwegs', keine_lust: 'Keine Lust', sonstiges: 'Sonstiges' }

function tally<T>(items: T[], id: (t: T) => string): { key: T; count: number }[] {
  const map = new Map<string, { key: T; count: number }>()
  for (const item of items) {
    const k = id(item)
    const entry = map.get(k)
    if (entry) entry.count++
    else map.set(k, { key: item, count: 1 })
  }
  return [...map.values()].sort((a, b) => b.count - a.count)
}

/** Welche Termine fallen aus, wann, wo und warum (SPEC.md Abschnitt 7.4). Betrachtet die letzten `weeks` Wochen. */
export function skipAnalysis(slots: Slot[], sessions: Pick<Session, 'startedAt' | 'sport' | 'activity'>[], skips: SkipEvent[], now: Date, weeks = 12): SkipAnalysis {
  const since = addDays(weekStartOf(now), -7 * (weeks - 1)).toISOString()
  const today = startOfDay(now)
  const past = slots.filter((s) => s.start >= since && new Date(s.start) < today)
  type Slotkey = { weekday: number; daypart: Daypart; location: Location }
  const keyOf = (s: Slot): Slotkey => ({ weekday: isoWeekday(new Date(s.start)), daypart: daypartOf(new Date(s.start)), location: s.location })
  const id = (k: Slotkey) => `${k.weekday}:${k.daypart}:${k.location}`
  const failedSlots: Slot[] = []
  const reasons: SkipReason[] = []
  const templates: string[] = []
  const usedSkips = new Set<string>()
  const ranks = dayRanks(past)
  for (const slot of past) {
    const start = new Date(slot.start)
    const status = slotStatus({ id: slot.id, start, sport: slot.sport, rank: ranks.get(slot.id) }, sessions, skips, now)
    if (status !== 'skipped' && status !== 'missed') continue
    failedSlots.push(slot)
    const day = dayKey(start)
    const skip = skips.find((s) => s.slotId === slot.id) ?? skips.find((s) => !s.slotId && dayKey(new Date(s.date)) === day)
    if (skip) {
      usedSkips.add(skip.id)
      reasons.push(skip.reason)
      if (skip.plannedTemplateId) templates.push(skip.plannedTemplateId)
    }
  }
  // „Heute auslassen" an Tagen ohne Termin
  const loose = skips.filter((s) => !usedSkips.has(s.id) && !s.slotId && s.date >= since && new Date(s.date) < today)
  for (const s of loose) {
    reasons.push(s.reason)
    if (s.plannedTemplateId) templates.push(s.plannedTemplateId)
  }

  const totals = tally(past.map(keyOf), id)
  const bySlot = tally(failedSlots.map(keyOf), id).map((c) => ({ ...c, total: totals.find((t) => id(t.key) === id(c.key))?.count }))
  const byLocation = tally(failedSlots.map((s) => s.location), (l) => l).map((c) => ({ ...c, total: past.filter((s) => s.location === c.key).length }))
  const byReason = tally(reasons, (r) => r)
  const byTemplate = tally(templates, (t) => t)
  const failed = failedSlots.length + loose.length

  let summary: string
  if (past.length === 0 && failed === 0) summary = 'Noch keine vergangenen Termine. Die Auswertung füllt sich mit den Wochen.'
  else if (failed === 0) summary = 'Kein Termin ist ausgefallen.'
  else {
    const top = [...bySlot].sort((a, b) => b.count / (b.total ?? 1) - a.count / (a.total ?? 1) || b.count - a.count).find((c) => c.count >= 2)
    const reason = byReason[0] ? `, meist „${REASON[byReason[0].key]}"` : ''
    if (top) {
      const share = Math.round((top.count / (top.total ?? top.count)) * 100)
      summary = `Du lässt ${WEEKDAY[top.key.weekday]} ${top.key.daypart === 'morning' ? 'morgens' : 'abends'} (${top.key.location === 'gym' ? 'Gym' : 'Home'}) in ${share} % der Wochen ausfallen${reason}.`
    } else {
      summary = `${failed} von ${past.length} Terminen ${failed === 1 ? 'ist' : 'sind'} ausgefallen${reason}. Ein Muster ist noch nicht zu erkennen.`
    }
  }
  return { failed, total: past.length, bySlot, byLocation, byReason, byTemplate, summary }
}
