import { SEED_AVAILABILITY, SEED_SETTINGS, SEED_TARGETS } from '../seed/defaults.ts'
import { SEED_EXERCISES } from '../seed/exercises.ts'
import { SEED_TEMPLATES } from '../seed/templates.seed.ts'
import type { WorkoutTemplate } from '../types.ts'
import type { PumpiDB } from './schema.ts'

/**
 * Die mitgelieferten Workouts starten als Bibliothek, ohne festen Wochentag und ohne Vorliebe: wer wann was trainiert
 * und was er gern macht, legt jede Person selbst fest.
 */
export function neutralTemplate(t: WorkoutTemplate): WorkoutTemplate {
  const { standardPos: _pos, preferredSlot: _slot, ...rest } = t
  return { ...rest, isStandard: false, preference: 'neutral' }
}

/** Füllt eine leere Datenbank mit Übungen, Vorlagen, Zielen und Einstellungen. Tut nichts, wenn schon Daten da sind. */
export async function ensureSeeded(db: PumpiDB): Promise<boolean> {
  return db.transaction(
    'rw',
    [db.settings, db.exercises, db.templates, db.targets, db.availabilityTemplates],
    async () => {
      if (await db.settings.get('main')) return false
      await db.exercises.bulkPut(SEED_EXERCISES)
      await db.templates.bulkPut(SEED_TEMPLATES.map(neutralTemplate))
      await db.targets.bulkPut(SEED_TARGETS)
      await db.availabilityTemplates.put(SEED_AVAILABILITY)
      await db.settings.put(SEED_SETTINGS)
      return true
    },
  )
}

/**
 * Beim Start: Übungen nachziehen, die ein Update zum Startbestand hinzugefügt hat.
 * Was es schon gibt (auch von dir geändert), bleibt unangetastet. Liefert die Zahl der neuen Übungen.
 */
export async function syncSeedExercises(db: PumpiDB): Promise<number> {
  return db.transaction('rw', db.settings, db.exercises, async () => {
    if (!(await db.settings.get('main'))) return 0
    const have = new Set(await db.exercises.toCollection().primaryKeys())
    const missing = SEED_EXERCISES.filter((e) => !have.has(e.id))
    if (missing.length > 0) await db.exercises.bulkAdd(missing)
    return missing.length
  })
}

/** Löscht alles und spielt den Seed neu ein. */
export async function resetToSeed(db: PumpiDB): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    for (const table of db.tables) await table.clear()
  })
  await ensureSeeded(db)
}
