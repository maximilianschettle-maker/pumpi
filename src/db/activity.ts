import { MODULE_BY_ID } from '../sports/index.ts'
import { INTENSITIES, MUSCLE_IDS, type Intensity, type MuscleId, type Session, type SportId } from '../types.ts'
import type { PumpiDB } from './schema.ts'

export interface ActivityInput {
  start: Date
  minutes: number
  /** fehlt: Standardintensität der Sportart */
  intensity?: Intensity
  /** gefühlte Anstrengung 1–5, freiwillig */
  effort?: number
  /** besonders beanspruchte Muskeln, freiwillig */
  strained?: MuscleId[]
  slotId?: string
}

/**
 * Trägt eine Einheit ein (Pole Dance, Tanzen): Sportart, Dauer, Intensität. Kalorien und Muskelbelastung
 * werden daraus beim Anzeigen berechnet (engine/sportLoad.ts); gespeichert wird nur die Eingabe und das
 * Körpergewicht des Tages. Es entstehen keine Sätze: Die Belastung bleibt getrennt vom Krafttraining.
 */
export async function logActivity(db: PumpiDB, sport: SportId, input: ActivityInput): Promise<Session | undefined> {
  const module = MODULE_BY_ID.get(sport)
  if (!module?.activity || !(input.minutes > 0)) return undefined
  const activity: NonNullable<Session['activity']> = {
    minutes: Math.round(input.minutes),
    intensity: input.intensity && INTENSITIES.includes(input.intensity) ? input.intensity : module.activity.load.defaultIntensity,
  }
  if (input.effort) activity.effort = Math.min(5, Math.max(1, Math.round(input.effort)))
  const strained = (input.strained ?? []).filter((m) => MUSCLE_IDS.includes(m))
  if (strained.length) activity.strained = strained
  return db.transaction('rw', db.sessions, db.bodyWeights, async () => {
    const weight = await db.bodyWeights.where('date').belowOrEqual(new Date(input.start.getTime() + 24 * 3_600_000).toISOString()).last()
    if (weight) activity.weightKg = weight.kg
    const session: Session = {
      id: crypto.randomUUID(),
      templateName: module.name,
      isFreeWorkout: false,
      blockNo: 0,
      isDeload: false,
      startedAt: input.start.toISOString(),
      endedAt: new Date(input.start.getTime() + input.minutes * 60_000).toISOString(),
      location: 'home',
      status: 'completed',
      plannedExercises: [],
      sport,
      activity,
    }
    if (input.slotId) session.slotId = input.slotId
    await db.sessions.add(session)
    return session
  })
}

/**
 * Aufräumen beim Start: Früher wurden Einheiten als geschätzte Sätze einer versteckten Belastungs-Übung
 * gespeichert und zählten so in die Satz-Ziele. Diese Sätze und Übungen entfallen; die Einheiten selbst
 * (Dauer, Anstrengung) bleiben und werden jetzt über das Sportprofil gerechnet.
 */
export async function removeLegacyActivityLogs(db: PumpiDB): Promise<number> {
  return db.transaction('rw', db.setLogs, db.exercises, async () => {
    const removed = await db.setLogs.where('exerciseId').startsWith('aktiv-').delete()
    await db.exercises.where('id').startsWith('aktiv-').delete()
    return removed
  })
}

/** Meldet Muskelkater (leere Liste: Meldung löschen). */
export async function setSoreness(db: PumpiDB, muscles: MuscleId[], now = new Date()): Promise<void> {
  await db.settings.update('main', { soreness: muscles.length ? { muscles, at: now.toISOString() } : undefined })
}

/** Speichert eigene Werte für ein Sportprofil; `undefined` setzt es auf den Standard zurück. */
export async function saveSportProfile(db: PumpiDB, sport: SportId, override: import('../types.ts').SportProfileOverride | undefined): Promise<void> {
  const settings = await db.settings.get('main')
  const next = { ...settings?.sportProfiles }
  if (override) next[sport] = override
  else delete next[sport]
  await db.settings.update('main', { sportProfiles: next })
}
