import type { Daypart } from '../types.ts'

export const HOUR_MS = 3_600_000

export function startOfDay(d: Date): Date {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}

export function addDays(d: Date, days: number): Date {
  const x = new Date(d)
  x.setDate(x.getDate() + days)
  return x
}

/** Kalendertag in Ortszeit, 'YYYY-MM-DD' */
export function dayKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/**
 * Beginn des Volumen-Fensters: heute plus die 6 Kalendertage davor.
 * Bewusst keine 7 × 24 Stunden: sonst zählt am Montagmorgen das Training vom letzten
 * Montagmorgen noch mit und die App hielte dessen Muskeln für erledigt.
 */
export function windowStart(now: Date): Date {
  return addDays(startOfDay(now), -6)
}

/** 1 = Montag … 7 = Sonntag */
export function isoWeekday(d: Date): number {
  return d.getDay() === 0 ? 7 : d.getDay()
}

export function daypartOf(d: Date): Daypart {
  return d.getHours() < 14 ? 'morning' : 'evening'
}

const WEEKDAYS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']

/** „Do 19:00" */
export function formatDayTime(d: Date): string {
  return `${WEEKDAYS[d.getDay()]} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** Montag 00:00 der Woche, in der `d` liegt. */
export function weekStartOf(d: Date): Date {
  return addDays(startOfDay(d), 1 - isoWeekday(d))
}

/** Zeitpunkt eines Termins: Wochentag (1 = Montag) und 'HH:MM' in der Woche ab `weekStart`. */
export function slotDate(weekStart: Date, weekday: number, time: string): Date {
  const [h, m] = time.split(':').map(Number)
  const d = addDays(weekStart, weekday - 1)
  d.setHours(h || 0, m || 0, 0, 0)
  return d
}

/** 'HH:MM' */
export function timeOf(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
