import { dayRanks } from './planner.ts'
import type { Exercise, Location, Session, SetLog, SkipEvent, SkipReason, Slot, SportId, VolumeTarget } from '../types.ts'
import { sessionMinutes } from './sessionStats.ts'
import { addDays, dayKey, startOfDay, weekStartOf } from './time.ts'
import { groupWeight } from './volume.ts'

/** Erster Tag des Monats, `n` Monate weiter (oder zurück). */
export function addMonths(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth() + n, 1)
}

/** 'YYYY-MM' */
export function monthKey(d: Date): string {
  return dayKey(d).slice(0, 7)
}

/** Monat aus 'YYYY-MM' oder 'YYYY-MM-DD'; bei Unsinn `undefined`. */
export function parseMonth(text: string | null | undefined): Date | undefined {
  const m = /^(\d{4})-(\d{2})/.exec(text ?? '')
  if (!m) return undefined
  const month = Number(m[2])
  return month >= 1 && month <= 12 ? new Date(Number(m[1]), month - 1, 1) : undefined
}

export interface CalendarCell {
  /** 'YYYY-MM-DD' */
  key: string
  date: Date
  /** falsch bei den Auffüll-Tagen aus dem Monat davor oder danach */
  inMonth: boolean
}

/** Wochen des Monats, jede von Montag bis Sonntag; Randwochen sind mit Nachbartagen aufgefüllt. */
export function monthGrid(month: Date): CalendarCell[][] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1)
  const weeks: CalendarCell[][] = []
  for (let start = weekStartOf(first); start.getMonth() === first.getMonth() || start < first; start = addDays(start, 7)) {
    weeks.push(
      Array.from({ length: 7 }, (_, i) => {
        const date = addDays(start, i)
        return { key: dayKey(date), date, inMonth: date.getMonth() === first.getMonth() }
      }),
    )
  }
  return weeks
}

/**
 * Was an einem Tag im Kalender steht.
 * gym/home: Krafttraining, activity: Einheit einer Sportart, stretch: Dehnen,
 * planned: offener Termin, missed: verstrichener Termin ohne Training, skipped: abgesagt.
 */
export type EntryKind = 'gym' | 'home' | 'activity' | 'stretch' | 'planned' | 'missed' | 'skipped'

export interface CalendarEntry {
  kind: EntryKind
  /** ISO-Zeitpunkt */
  at: string
  title: string
  session?: Session
  slot?: Slot
  sport?: SportId
  location?: Location
  /** Dauer in Minuten, bei Terminen die geplante Zeit */
  minutes?: number
  reason?: SkipReason
}

export const isTraining = (e: CalendarEntry) => !!e.session

export interface CalendarNames {
  /** Namen der Vorlagen, für fest belegte Termine */
  templates: Map<string, string>
  /** Namen der Sportarten */
  sports: Map<string, string>
  /** vom Wochenplaner belegte Termine: Name des Workouts je Termin */
  slots?: Map<string, string>
}

function sessionEntry(s: Session, names: CalendarNames): CalendarEntry {
  const base = { at: s.startedAt, session: s, sport: s.sport }
  if (s.stretch) {
    return { ...base, kind: 'stretch', title: s.templateName ?? 'Stretching', minutes: Math.round(s.stretch.reduce((sum, p) => sum + p.seconds, 0) / 60) }
  }
  if (s.activity) {
    return { ...base, kind: 'activity', title: s.templateName ?? names.sports.get(s.sport ?? '') ?? 'Einheit', minutes: s.activity.minutes }
  }
  // nachgetragene Trainings haben keine gemessene Dauer
  return { ...base, kind: s.location, location: s.location, title: s.templateName ?? 'Freies Workout', minutes: s.backfilled ? undefined : sessionMinutes(s) }
}

/**
 * Alle Einträge je Kalendertag: beendete Trainings und Einheiten, dazu die Termine,
 * an denen (noch) nichts trainiert wurde. Je Tag nach Uhrzeit sortiert.
 */
export function calendarEntries(sessions: Session[], slots: Slot[], skips: SkipEvent[], names: CalendarNames, now: Date): Map<string, CalendarEntry[]> {
  const days = new Map<string, CalendarEntry[]>()
  const add = (e: CalendarEntry) => {
    const key = dayKey(new Date(e.at))
    days.set(key, [...(days.get(key) ?? []), e])
  }
  for (const s of sessions) if (s.status !== 'running') add(sessionEntry(s, names))

  const today = startOfDay(now)
  const linked = new Set(sessions.map((s) => s.slotId).filter(Boolean))
  // zwei Termine derselben Art an einem Tag: erst das zweite Training erledigt den zweiten
  const ranks = dayRanks(slots)
  for (const slot of slots) {
    const start = new Date(slot.start)
    const title = slot.customName ?? names.slots?.get(slot.id) ?? (slot.sport ? names.sports.get(slot.sport) : names.templates.get(slot.assignedTemplateId ?? '')) ?? 'Training'
    const base = { at: slot.start, slot, sport: slot.sport, location: slot.sport ? undefined : slot.location, minutes: slot.maxMinutes, title }
    if (slot.status === 'skipped') {
      const skip = skips.find((k) => k.slotId === slot.id)
      add({ ...base, kind: 'skipped', reason: skip?.reason })
      continue
    }
    // Termin erledigt: verknüpft oder am selben Tag ein passendes Training
    const done =
      slot.status === 'done' ||
      linked.has(slot.id) ||
      (days.get(dayKey(start)) ?? []).filter((e) => e.session && (slot.sport ? e.session.sport === slot.sport : !e.session.activity && !e.session.stretch)).length > (ranks.get(slot.id) ?? 0)
    if (done) continue
    add({ ...base, kind: start < today ? 'missed' : 'planned' })
  }
  for (const list of days.values()) list.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))
  return days
}

export interface MonthSummary {
  /** Trainings und Einheiten zusammen */
  count: number
  /** Tage mit mindestens einem Training */
  days: number
  minutes: number
  missed: number
  skipped: number
  /** nachgetragene Trainings: ohne gemessene Dauer */
  backfilled: number
  /** wie oft welches Workout, häufigstes zuerst */
  byTitle: { title: string; count: number }[]
  /** Anzahl je Art */
  byKind: Partial<Record<EntryKind, number>>
}

export function monthSummary(days: Map<string, CalendarEntry[]>, month: Date): MonthSummary {
  const prefix = monthKey(month)
  const titles = new Map<string, number>()
  const out: MonthSummary = { count: 0, days: 0, minutes: 0, missed: 0, skipped: 0, backfilled: 0, byTitle: [], byKind: {} }
  for (const [key, entries] of days) {
    if (!key.startsWith(prefix)) continue
    const trained = entries.filter(isTraining)
    if (trained.length > 0) out.days++
    for (const e of entries) {
      if (e.kind === 'missed') out.missed++
      if (e.kind === 'skipped') out.skipped++
      if (!e.session) continue
      out.count++
      if (e.session.backfilled) out.backfilled++
      out.minutes += e.minutes ?? 0
      out.byKind[e.kind] = (out.byKind[e.kind] ?? 0) + 1
      titles.set(e.title, (titles.get(e.title) ?? 0) + 1)
    }
  }
  out.byTitle = [...titles].map(([title, count]) => ({ title, count })).sort((a, b) => b.count - a.count || a.title.localeCompare(b.title, 'de'))
  return out
}

/** Längste Folge von Tagen am Stück mit Training, die im Monat liegt. */
export function longestStreak(days: Map<string, CalendarEntry[]>, month: Date): number {
  let best = 0
  let run = 0
  for (let d = new Date(month.getFullYear(), month.getMonth(), 1); d.getMonth() === month.getMonth(); d = addDays(d, 1)) {
    run = (days.get(dayKey(d)) ?? []).some(isTraining) ? run + 1 : 0
    best = Math.max(best, run)
  }
  return best
}

export interface SessionDigest {
  sets: number
  /** Zielgruppen nach Sätzen, größte zuerst */
  groups: { id: string; label: string; sets: number }[]
  /** Übungen in der Reihenfolge, in der sie geloggt wurden */
  exercises: { id: string; name: string; sets: number }[]
}

/** Kurzfassung eines Trainings für die Tagesansicht: was wurde wie viel trainiert. */
export function sessionDigest(logs: SetLog[], exercises: Map<string, Exercise>, targets: VolumeTarget[]): SessionDigest {
  const byExercise = new Map<string, number>()
  for (const l of [...logs].sort((a, b) => (a.loggedAt < b.loggedAt ? -1 : 1))) byExercise.set(l.exerciseId, (byExercise.get(l.exerciseId) ?? 0) + 1)
  const groups = targets
    .map((t) => {
      let sets = 0
      for (const [id, n] of byExercise) {
        const exercise = exercises.get(id)
        if (exercise) sets += n * groupWeight(exercise, t.muscles)
      }
      return { id: t.id, label: t.label, sets }
    })
    .filter((g) => g.sets > 0)
    .sort((a, b) => b.sets - a.sets)
  return {
    sets: logs.length,
    groups,
    exercises: [...byExercise].map(([id, sets]) => ({ id, name: exercises.get(id)?.name ?? id, sets })),
  }
}
