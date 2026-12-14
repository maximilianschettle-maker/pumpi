import type { Daypart, Equipment, Location, Preference, PreferredSlot, SkipReason } from '../types.ts'

export const LOCATION_LABEL: Record<Location, string> = { gym: 'Gym', home: 'Home' }

export const EQUIPMENT_LABEL: Record<Equipment, string> = {
  barbell: 'Langhantel',
  dumbbell: 'Kurzhantel',
  machine: 'Maschine',
  cable: 'Kabel',
  bodyweight: 'Körpergewicht',
  vest: 'Weste',
  band: 'Band',
}

export const PREFERENCE_LABEL: Record<Preference, string> = { gern: 'Gern', neutral: 'Neutral', selten: 'Selten' }

export const WEEKDAY_SHORT = ['', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

export const DAYPART_LABEL: Record<Daypart, string> = { morning: 'morgens', evening: 'abends' }

export function slotLabel(slot: PreferredSlot): string {
  return `${WEEKDAY_SHORT[slot.weekday]} ${DAYPART_LABEL[slot.daypart]}`
}

/** 2 → „2", 2.5 → „2,5" */
export function formatSets(n: number): string {
  return (Math.round(n * 10) / 10).toString().replace('.', ',')
}

/** „1 Satz", „3 Sätze" */
export function setsLabel(n: number): string {
  return n === 1 ? '1 Satz' : `${n} Sätze`
}

export const SKIP_REASONS: [SkipReason, string][] = [
  ['zeit', 'Zeit'],
  ['muede', 'Müde'],
  ['krank', 'Krank'],
  ['arbeit', 'Arbeit'],
  ['unterwegs', 'Unterwegs'],
  ['keine_lust', 'Keine Lust'],
  ['sonstiges', 'Sonstiges'],
]
export const SKIP_REASON_LABEL = Object.fromEntries(SKIP_REASONS) as Record<SkipReason, string>
