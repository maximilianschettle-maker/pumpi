import { SEED_AVAILABILITY, SEED_SETTINGS, SEED_TARGETS } from '../seed/defaults.ts'
import { SEED_EXERCISES, SEED_EXERCISE_BY_ID } from '../seed/exercises.ts'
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

/**
 * Einmalig (18.12.2026): „Oberkörper komplett" enthielt Beinbeuger sitzend. In vorhandenen Datenbanken zieht die Übung
 * nach „Beine + Ziehen" um (vor die letzte Übung), ihren Platz samt Supersatz nimmt Trizepsdrücken am Kabel ein.
 * Wer die Workouts danach von Hand anders baut, behält seinen Stand.
 */
export async function syncUpperBodyTemplate(db: PumpiDB): Promise<boolean> {
  return db.transaction('rw', db.settings, db.templates, async () => {
    const settings = await db.settings.get('main')
    if (!settings || settings.upperBodyFixed) return false
    await db.settings.update('main', { upperBodyFixed: true })
    const upper = await db.templates.get('std-1')
    const next = SEED_EXERCISE_BY_ID.get('trizepsdruecken-am-kabel')
    if (!upper || upper.source !== 'seed' || !next) return false
    const ids = upper.exercises.map((e) => e.exerciseId)
    if (!ids.includes('beinbeuger-sitzend') || ids.includes(next.id)) return false
    const moved = upper.exercises.find((e) => e.exerciseId === 'beinbeuger-sitzend')!
    await db.templates.update('std-1', {
      exercises: upper.exercises.map((e) => (e === moved ? { ...e, exerciseId: next.id, repMin: next.repMin, repMax: next.repMax } : e)),
    })
    const legs = await db.templates.get('std-5')
    if (legs && legs.source === 'seed' && !legs.exercises.some((e) => e.exerciseId.startsWith('beinbeuger-'))) {
      const { supersetGroup: _group, ...single } = moved
      const list = [...legs.exercises]
      list.splice(Math.max(0, list.length - 1), 0, single)
      await db.templates.update('std-5', { exercises: list })
    }
    return true
  })
}

/** Workouts, die am 18.12.2026 englische Namen bekommen haben: id, alter Name, neuer Name */
export const RENAMED_TEMPLATES: [string, string, string][] = [
  ['std-1', 'Oberkörper komplett', 'Full Upper Body'],
  ['std-2', 'Ziehen + Bizeps', 'Pull + Biceps'],
  ['std-3', 'Beine + Drücken', 'Legs + Push'],
  ['std-4', 'Drücken + Trizeps', 'Push + Triceps'],
  ['std-5', 'Beine + Ziehen', 'Legs + Pull'],
  ['ganzkoerper-gym', 'Ganzkörper Gym', 'Full Body Gym'],
  ['ganzkoerper-home', 'Ganzkörper Home', 'Full Body Home'],
  ['oberkoerper-home', 'Oberkörper Home', 'Upper Body Home'],
  ['arme-schultern', 'Arme + Schultern', 'Arms + Shoulders'],
  ['beine-gym-kompakt', 'Beine Gym kompakt', 'Quick Legs Gym'],
  ['beine-home', 'Beine Home', 'Legs Home'],
]

/**
 * Einmalig (18.12.2026): gibt den mitgelieferten Workouts in vorhandenen Datenbanken die englischen Namen.
 * Wer ein Workout selbst umbenannt hat, behält seinen Namen. Gespeicherte Trainings bleiben, wie sie sind.
 */
export async function syncTemplateNames(db: PumpiDB): Promise<number> {
  return db.transaction('rw', db.settings, db.templates, async () => {
    const settings = await db.settings.get('main')
    if (!settings || settings.namesRenamed) return 0
    await db.settings.update('main', { namesRenamed: true })
    let count = 0
    for (const [id, before, after] of RENAMED_TEMPLATES) {
      const t = await db.templates.get(id)
      if (!t || t.name !== before) continue
      await db.templates.update(id, { name: after })
      count++
    }
    return count
  })
}

/** Löscht alles und spielt den Seed neu ein. */
export async function resetToSeed(db: PumpiDB): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    for (const table of db.tables) await table.clear()
  })
  await ensureSeeded(db)
}
