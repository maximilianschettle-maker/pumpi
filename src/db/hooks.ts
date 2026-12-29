import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState } from 'react'
import { fitTemplates } from '../engine/fit.ts'
import { withGear, withoutVest } from '../engine/gear.ts'
import { suggestable } from '../engine/mute.ts'
import { activeTemplates, exerciseActive, profileOf } from '../sports/profile.ts'
import type { Exercise, ProfileEntry } from '../types.ts'
import { db } from './schema.ts'

/** Alle Übungen als Map. `undefined`, solange die Datenbank noch lädt. */
export function useExerciseMap(): Map<string, Exercise> | undefined {
  const list = useLiveQuery(async () => {
    const gear = (await db.settings.get('main'))?.homeGear
    return (await db.exercises.toArray()).map((e) => withoutVest(e, gear))
  }, [])
  return useMemo(() => (list ? new Map(list.map((e) => [e.id, e])) : undefined), [list])
}

/** Vorlagen der gewählten Sportarten, so wie Empfehlung und Wochenplaner sie sehen. */
export function useTemplates() {
  return useLiveQuery(async () => {
    const settings = await db.settings.get('main')
    return fitTemplates(activeTemplates(await db.templates.toArray(), profileOf(settings), settings?.standardCustom), await db.exercises.toArray(), settings)
  }, [])
}

export function useProfile(): ProfileEntry[] | undefined {
  return useLiveQuery(async () => profileOf(await db.settings.get('main')), [])
}

/** Übungen, die im aktuellen Profil zur Auswahl stehen; die Orte richten sich nach dem Equipment zu Hause. */
export function useActiveExercises(): Exercise[] | undefined {
  return useLiveQuery(async () => {
    const settings = await db.settings.get('main')
    const profile = profileOf(settings)
    return withGear((await db.exercises.toArray()).filter((e) => exerciseActive(e, profile)), settings?.homeGear).map((e) => withoutVest(e, settings?.homeGear))
  }, [])
}

/**
 * Darf die App diese Übung von sich aus vorschlagen? Nicht, wenn sie abgewählt ist oder eine Skill-Stufe, die noch
 * nicht erreicht ist. Solange die Einstellungen laden, gilt alles als erlaubt.
 */
export function useSuggestable(): (ex: Exercise) => boolean {
  const settings = useSettings()
  return useMemo(() => {
    const now = new Date()
    return (ex: Exercise) => !settings || suggestable(ex, settings, now)
  }, [settings])
}

/** Flexibility-/Conditioning-Übungen des Stretching-Moduls: zur Auswahl in einem Flexibility-Workout. */
export function useFlexExercises(): Exercise[] | undefined {
  return useLiveQuery(async () => (await db.exercises.toArray()).filter((e) => !!e.flex), [])
}

export function useTargets() {
  return useLiveQuery(() => db.targets.orderBy('id').toArray().then((t) => t.sort((a, b) => a.order - b.order)), [])
}

export function useSettings() {
  return useLiveQuery(() => db.settings.get('main'), [])
}

/**
 * Alles, was die Empfehlungs-Logik aus der Datenbank braucht: Logs der letzten 14 Tage,
 * beendete Trainings und Auslass-Einträge. `undefined`, solange noch geladen wird.
 */
export function useHistory(now: Date) {
  const day = now.toDateString()
  return useLiveQuery(async () => {
    const since = new Date(now)
    since.setDate(since.getDate() - 14)
    const [logs, sessions, skips, running] = await Promise.all([
      db.setLogs.where('loggedAt').above(since.toISOString()).toArray(),
      db.sessions.where('status').anyOf('completed', 'aborted').toArray(),
      db.skipEvents.where('date').above(since.toISOString()).toArray(),
      db.sessions.where('status').equals('running').first(),
    ])
    // Sätze des laufenden Trainings zählen erst, wenn es beendet ist
    return { logs: running ? logs.filter((l) => l.sessionId !== running.id) : logs, sessions, skips, running }
  }, [day])
}

/** Aktuelle Zeit, jede Minute aufgefrischt. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const i = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(i)
  }, [])
  return now
}
