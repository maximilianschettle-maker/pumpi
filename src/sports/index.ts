import type { Exercise, SportId, SportLoadProfile, WorkoutTemplate } from '../types.ts'
import type { Skill } from './skills.ts'
import { POLE, TANZEN } from './activities.ts'
import { CALISTHENICS } from './calisthenics.ts'
import { STRETCHING } from './stretching.ts'

/**
 * Ein Sportarten-Modul bringt alles mit, was die Sportart braucht. Solange es nicht im Profil steht,
 * ist nichts davon in der App: keine Übungen, keine Vorlagen, keine Einstellungen.
 */
export interface SportModule {
  id: SportId
  name: string
  /** 'activity': Einheiten mit Dauer und Anstrengung statt Sätzen. 'mobility': Dehnen nach Zeit. 'skills': nur Ziele mit Messwerten und geteilte Workouts. Fehlt: Krafttraining. */
  kind?: 'activity' | 'mobility' | 'skills'
  summary: string
  detail?: string
  /** nur Einheiten: übliche Dauer und das Sportprofil (MET, Muskel-Faktoren, Aspekte, Regeneration) */
  activity?: { defaultMinutes: number; load: SportLoadProfile }
  /** kommen beim Aktivieren in die Datenbank */
  exercises: Exercise[]
  templates: WorkoutTemplate[]
  /** Leitern von Übungen; im Plan steht die aktuelle Stufe */
  skills?: Skill[]
  /** wie das Modul mit dem bestehenden Plan zusammenspielt; die erste Option ist der Standard */
  options?: { id: string; label: string; description: string }[]
}

const KRAFT: SportModule = {
  id: 'kraft',
  name: 'Kraftsport',
  summary: 'Training mit Gewichten, im Gym oder zu Hause. Ziele in Sätzen je Muskelgruppe.',
  // Übungen und Vorlagen sind der Startbestand der App
  exercises: [],
  templates: [],
}

const AKROBATIK: SportModule = {
  id: 'akrobatik',
  name: 'Akrobatik',
  kind: 'skills',
  summary: 'Radschlag, Brücke, Bogengang, Needle und Scorpion als Ziele mit Messwerten und Voraussetzungen.',
  detail: 'Bringt keine eigenen Kraft-Workouts und kein Wochenziel mit. Du wählst Ziele, misst nach und hakst Voraussetzungen ab; dazu gibt es das Workout „Handstand Strength & Mobility". Mit Flexibility & Mobility zusammen stehen alle Workouts und der Generator bereit.',
  exercises: [],
  templates: [],
}

export const MODULES: SportModule[] = [KRAFT, CALISTHENICS, POLE, TANZEN, STRETCHING, AKROBATIK]
export const MODULE_BY_ID = new Map(MODULES.map((m) => [m.id, m]))

/** Vorgesehen, aber noch nicht gebaut (SPEC.md Abschnitt 12). */
export const PLANNED_SPORTS: string[] = []
