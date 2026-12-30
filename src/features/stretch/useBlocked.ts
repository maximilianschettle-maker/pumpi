import { useMemo } from 'react'
import { useExerciseMap, useHistory, useNow, useSettings } from '../../db/hooks.ts'
import { blockedMuscles, lastLoads } from '../../engine/recovery.ts'
import { sportBlocks } from '../../engine/sportLoad.ts'
import { MUSCLE_IDS, type Exercise, type MuscleId, type Session, type SetLog, type Settings } from '../../types.ts'

/**
 * Muskeln, die gerade nicht erholt sind: aus Kraft-Sätzen, fordernden Flexibility-Übungen, Sport-Einheiten und gemeldetem
 * Muskelkater. Dieselbe Rechnung wie beim Krafttraining. `undefined`, solange die Daten laden.
 */
export function useBlockedMuscles(): ReadonlySet<MuscleId> | undefined {
  const now = useNow()
  const history = useHistory(now)
  const exercises = useExerciseMap()
  const settings = useSettings()
  return useMemo(() => {
    if (!history || !exercises || !settings) return undefined
    return blockedAt(history, exercises, settings, now)
  }, [history, exercises, settings, now])
}

/** Die Rechnung hinter `useBlockedMuscles`, für Stellen, die Verlauf und Einstellungen schon geladen haben (Wochenplan). */
export function blockedAt(history: { logs: SetLog[]; sessions: Session[] }, exercises: Map<string, Exercise>, settings: Settings, now: Date): ReadonlySet<MuscleId> {
  const loads = lastLoads(history.logs, exercises, now)
  const blocks = sportBlocks(history.sessions, settings)
  const all = { primaryMuscles: [...MUSCLE_IDS] } as unknown as Exercise
  return new Set(blockedMuscles(all, loads, settings, now, blocks).map((b) => b.muscle))
}
