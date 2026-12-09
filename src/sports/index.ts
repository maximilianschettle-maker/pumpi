import type { Exercise, SportId, WorkoutTemplate } from '../types.ts'
import { CALISTHENICS } from './calisthenics.ts'

/**
 * Ein Sportarten-Modul bringt alles mit, was die Sportart braucht. Solange es nicht im Profil steht,
 * ist nichts davon in der App: keine Übungen, keine Vorlagen, keine Einstellungen.
 */
export interface SportModule {
  id: SportId
  name: string
  summary: string
  detail?: string
  /** kommen beim Aktivieren in die Datenbank */
  exercises: Exercise[]
  templates: WorkoutTemplate[]
  /** wie das Modul mit dem bestehenden Plan zusammenspielt; die erste Option ist der Standard */
  options?: { id: string; label: string; description: string }[]
}

const KRAFT: SportModule = {
  id: 'kraft',
  name: 'Kraftsport',
  summary: 'Training mit Gewichten im Gym und zu Hause mit Weste. Ziele in Sätzen je Muskelgruppe.',
  // Übungen und Vorlagen sind der Startbestand der App
  exercises: [],
  templates: [],
}

export const MODULES: SportModule[] = [KRAFT, CALISTHENICS]
export const MODULE_BY_ID = new Map(MODULES.map((m) => [m.id, m]))

/** Vorgesehen, aber noch nicht gebaut (SPEC.md Abschnitt 12). */
export const PLANNED_SPORTS = ['Stretching', 'Pole Dance', 'Tanzen']
