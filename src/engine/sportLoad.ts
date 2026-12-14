import { MODULE_BY_ID } from '../sports/index.ts'
import type { DimensionId, Intensity, MuscleId, Session, Settings, SportId, SportLoadProfile } from '../types.ts'
import type { MuscleBlock } from './recovery.ts'
import { HOUR_MS } from './time.ts'

/**
 * Belastung durch Sportarten ohne Sätze (Pole Dance, Tanzen …). Der Belastungsindex je Muskel ist ein
 * Schätzwert aus Sportprofil, Dauer und Intensität. Er wird getrennt von den Kraft-Sätzen geführt und ist
 * kein Maß für den Muskelaufbau-Reiz: Er zählt nicht in die Satz-Ziele, nur in Erholung und Heatmap.
 */

/** Modellwerte der Rechnung, an einer Stelle. */
export const SPORT_MODEL = {
  /** gefühlte Anstrengung 1–5 verschiebt die Belastung um je 10 % (3 = wie erwartet) */
  effortFactor: [1, 0.8, 0.9, 1, 1.1, 1.2],
  /** ab diesem Index gilt ein Muskel als stark beansprucht und braucht Erholung */
  blockFrom: 0.5,
  /** ab diesem Faktor ist ein Muskel Hauptmuskel der Sportart (Warnung bei Training direkt vor dem Kurs) */
  mainFrom: 0.8,
  /** Wochen-Index, bei dem die Heatmap die volle Farbe zeigt (etwa zwei Stunden volle Belastung) */
  fullWeek: 2,
  /** so lange plant die App gemeldeten Muskelkater ein */
  sorenessHours: 24,
}

export const INTENSITY_LABEL: Record<Intensity, string> = { leicht: 'leicht', mittel: 'mittel', intensiv: 'intensiv', sehr_intensiv: 'sehr intensiv' }

export const DIMENSION_LABEL: Record<DimensionId, string> = {
  kraft: 'Kraft',
  kraftausdauer: 'Kraftausdauer',
  griffkraft: 'Griffkraft',
  koordination: 'Koordination',
  beweglichkeit: 'Beweglichkeit',
  gleichgewicht: 'Gleichgewicht',
  ausdauer: 'Herz-Kreislauf',
  explosivkraft: 'Explosivkraft',
}

type Activity = NonNullable<Session['activity']>
type ProfileSettings = Pick<Settings, 'sportProfiles'> | undefined

/** Sportprofil mit den eigenen Werten des Nutzers über den Standardwerten. `undefined`: keine Einheiten-Sportart. */
export function sportProfile(sport: SportId | undefined, settings?: ProfileSettings): SportLoadProfile | undefined {
  const base = sport ? MODULE_BY_ID.get(sport)?.activity?.load : undefined
  if (!base) return undefined
  const own = settings?.sportProfiles?.[sport!]
  if (!own) return base
  return {
    category: own.category ?? base.category,
    met: { ...base.met, ...own.met },
    defaultIntensity: own.defaultIntensity ?? base.defaultIntensity,
    muscles: { ...base.muscles, ...own.muscles },
    dimensions: { ...base.dimensions, ...own.dimensions },
    recoveryHours: own.recoveryHours ?? base.recoveryHours,
  }
}

const FROM_EFFORT: Intensity[] = ['mittel', 'leicht', 'leicht', 'mittel', 'intensiv', 'sehr_intensiv']

/** Intensität der Einheit. Alte Einträge kennen nur die Anstrengung 1–5: daraus abgeleitet. */
export function intensityOf(activity: Pick<Activity, 'intensity' | 'effort'>, profile: SportLoadProfile): Intensity {
  return activity.intensity ?? (activity.effort ? FROM_EFFORT[activity.effort] : undefined) ?? profile.defaultIntensity
}

/** Kalorien nach MET: gesamt und aktiv (ohne den Ruheumsatz von 1 MET). */
export function calories(met: number, kg: number, minutes: number): { total: number; active: number } {
  const perMet = (3.5 * kg) / 200 * minutes
  return { total: Math.round(met * perMet), active: Math.round(Math.max(0, met - 1) * perMet) }
}

export interface ActivityLoad {
  intensity: Intensity
  met: number
  /** Belastungsindex je Muskel: Faktor × Stunden × Intensität (× gefühlte Anstrengung) */
  muscles: Partial<Record<MuscleId, number>>
  dimensions: Partial<Record<DimensionId, number>>
  /** fehlt, solange kein Körpergewicht bekannt ist */
  kcal?: { total: number; active: number }
  weightKg?: number
}

/** Was eine Einheit bedeutet: Kalorien, Belastungsindex je Muskel, Trainingsaspekte. */
export function activityLoad(activity: Activity, profile: SportLoadProfile, fallbackKg?: number): ActivityLoad {
  const intensity = intensityOf(activity, profile)
  const met = profile.met[intensity]
  // die Anstrengung zählt nur zusätzlich, wenn die Intensität eigens angegeben wurde
  const effort = activity.intensity && activity.effort ? (SPORT_MODEL.effortFactor[activity.effort] ?? 1) : 1
  const scale = (activity.minutes / 60) * (met / profile.met[profile.defaultIntensity]) * effort
  const muscles: Partial<Record<MuscleId, number>> = {}
  for (const [m, f] of Object.entries(profile.muscles) as [MuscleId, number][]) if (f > 0) muscles[m] = f * scale
  // besonders beanspruchte Muskeln zählen wie voll belastet
  for (const m of activity.strained ?? []) muscles[m] = Math.max(muscles[m] ?? 0, scale)
  const dimensions: Partial<Record<DimensionId, number>> = {}
  for (const [d, f] of Object.entries(profile.dimensions) as [DimensionId, number][]) if (f > 0) dimensions[d] = f * scale
  const weightKg = activity.weightKg ?? fallbackKg
  return { intensity, met, muscles, dimensions, kcal: weightKg ? calories(met, weightKg, activity.minutes) : undefined, weightKg }
}

/** Erholungsbedarf in Stunden für einen Belastungsindex; 0, wenn der Muskel nicht stark beansprucht wurde. */
export function recoveryHoursFor(index: number, profile: SportLoadProfile): number {
  if (index < SPORT_MODEL.blockFrom) return 0
  const [lo, hi] = profile.recoveryHours
  return lo + (hi - lo) * Math.min(1, (index - SPORT_MODEL.blockFrom) / (1 - SPORT_MODEL.blockFrom))
}

/** Muskeln, die nach der Einheit Erholung brauchen, mit dem Zeitraum. */
export function activityBlocks(start: Date, activity: Activity, profile: SportLoadProfile, cause: string): MuscleBlock[] {
  const end = start.getTime() + activity.minutes * 60_000
  const blocks: MuscleBlock[] = []
  for (const [muscle, index] of Object.entries(activityLoad(activity, profile).muscles) as [MuscleId, number][]) {
    const hours = recoveryHoursFor(index, profile)
    if (hours > 0) blocks.push({ muscle, from: start, until: new Date(end + hours * HOUR_MS), cause })
  }
  return blocks
}

type LoadSession = Pick<Session, 'sport' | 'activity' | 'startedAt' | 'status' | 'templateName'>

/** Erholungszeiten aus eingetragenen Einheiten und gemeldetem Muskelkater. */
export function sportBlocks(sessions: LoadSession[], settings: Pick<Settings, 'sportProfiles' | 'soreness'> | undefined): MuscleBlock[] {
  const blocks: MuscleBlock[] = []
  for (const s of sessions) {
    const profile = s.activity && s.status === 'completed' ? sportProfile(s.sport, settings) : undefined
    if (profile) blocks.push(...activityBlocks(new Date(s.startedAt), s.activity!, profile, s.templateName ?? 'Sport'))
  }
  const sore = settings?.soreness
  if (sore) {
    const from = new Date(sore.at)
    const until = new Date(from.getTime() + SPORT_MODEL.sorenessHours * HOUR_MS)
    for (const muscle of sore.muscles) blocks.push({ muscle, from, until, cause: 'Muskelkater' })
  }
  return blocks
}

/** Muskeln mit Muskelkater, solange die Meldung noch gilt. */
export function activeSoreness(settings: Pick<Settings, 'soreness'> | undefined, now: Date): MuscleId[] {
  const sore = settings?.soreness
  if (!sore || new Date(sore.at).getTime() + SPORT_MODEL.sorenessHours * HOUR_MS <= now.getTime()) return []
  return sore.muscles
}

/** Hauptmuskeln einer Sportart (für die Warnung „Training direkt vor dem Kurs"). */
export function mainMuscles(profile: SportLoadProfile): MuscleId[] {
  return (Object.entries(profile.muscles) as [MuscleId, number][]).filter(([, f]) => f >= SPORT_MODEL.mainFrom).map(([m]) => m)
}

export interface SportTotals {
  count: number
  minutes: number
  /** Summe der Belastungsindizes je Muskel */
  muscles: Partial<Record<MuscleId, number>>
  dimensions: Partial<Record<DimensionId, number>>
  kcalActive: number
  kcalTotal: number
  /** Einheiten ohne bekanntes Körpergewicht: ihre Kalorien fehlen in der Summe */
  withoutWeight: number
}

/** Alle Einheiten im Zeitraum zusammengezählt, getrennt von den Kraft-Sätzen. */
export function sportTotals(sessions: LoadSession[], settings: ProfileSettings, from: Date, to: Date, fallbackKg?: number): SportTotals {
  const a = from.toISOString()
  const b = to.toISOString()
  const out: SportTotals = { count: 0, minutes: 0, muscles: {}, dimensions: {}, kcalActive: 0, kcalTotal: 0, withoutWeight: 0 }
  for (const s of sessions) {
    if (!s.activity || s.status !== 'completed' || s.startedAt < a || s.startedAt > b) continue
    const profile = sportProfile(s.sport, settings)
    if (!profile) continue
    const load = activityLoad(s.activity, profile, fallbackKg)
    out.count++
    out.minutes += s.activity.minutes
    for (const [m, v] of Object.entries(load.muscles) as [MuscleId, number][]) out.muscles[m] = (out.muscles[m] ?? 0) + v
    for (const [d, v] of Object.entries(load.dimensions) as [DimensionId, number][]) out.dimensions[d] = (out.dimensions[d] ?? 0) + v
    if (load.kcal) {
      out.kcalActive += load.kcal.active
      out.kcalTotal += load.kcal.total
    } else out.withoutWeight++
  }
  return out
}
