import Dexie, { type EntityTable } from 'dexie'
import type { AvailabilityTemplate, BodyMeasure, BodyWeight, Exercise, FlexPhoto, Session, SetLog, Settings, SkipEvent, Slot, Tip, VolumeTarget, WorkoutTemplate } from '../types.ts'

export class PumpiDB extends Dexie {
  exercises!: EntityTable<Exercise, 'id'>
  templates!: EntityTable<WorkoutTemplate, 'id'>
  targets!: EntityTable<VolumeTarget, 'id'>
  sessions!: EntityTable<Session, 'id'>
  setLogs!: EntityTable<SetLog, 'id'>
  availabilityTemplates!: EntityTable<AvailabilityTemplate, 'id'>
  slots!: EntityTable<Slot, 'id'>
  skipEvents!: EntityTable<SkipEvent, 'id'>
  tips!: EntityTable<Tip, 'id'>
  bodyWeights!: EntityTable<BodyWeight, 'id'>
  bodyMeasures!: EntityTable<BodyMeasure, 'id'>
  flexPhotos!: EntityTable<FlexPhoto, 'id'>
  settings!: EntityTable<Settings, 'id'>

  constructor(name = 'pumpi') {
    super(name)
    this.version(1).stores({
      exercises: 'id',
      templates: 'id, location',
      targets: 'id',
      sessions: 'id, startedAt, templateId, slotId, status',
      setLogs: 'id, sessionId, exerciseId, loggedAt',
      availabilityTemplates: 'id',
      slots: 'id, weekStart, start',
      skipEvents: 'id, date',
      tips: 'id, date',
      bodyWeights: 'id, date',
      settings: 'id',
    })
    // Körpermaße (Umfänge) kamen später dazu
    this.version(2).stores({ bodyMeasures: 'id, date, site' })
    // Fotos zu Beweglichkeits-Zielen
    this.version(3).stores({ flexPhotos: 'id, goalId, at' })
  }
}

/** Alle Tabellen in fester Reihenfolge, für Backup und Import. */
export const TABLE_NAMES = [
  'exercises',
  'templates',
  'targets',
  'sessions',
  'setLogs',
  'availabilityTemplates',
  'slots',
  'skipEvents',
  'tips',
  'bodyWeights',
  'bodyMeasures',
  'flexPhotos',
  'settings',
] as const
export type TableName = (typeof TABLE_NAMES)[number]
/** Tabellen, die in älteren Sicherungen fehlen dürfen. */
export const LATER_TABLES: TableName[] = ['bodyMeasures', 'flexPhotos']

export const db = new PumpiDB()
