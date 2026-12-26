import type { FlexCondition, FlexExperience, FlexMeasure, FlexPhoto, TemplateExercise, WorkoutTemplate } from '../types.ts'
import type { PumpiDB } from './schema.ts'

/** Ziel zu „Meine Ziele" nehmen oder wieder herausnehmen. Messwerte bleiben in jedem Fall. */
export async function toggleFlexGoal(db: PumpiDB, goalId: string): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const mine = (await db.settings.get('main'))?.flexGoals ?? []
    await db.settings.update('main', { flexGoals: mine.includes(goalId) ? mine.filter((g) => g !== goalId) : [...mine, goalId] })
  })
}

export async function addFlexMeasure(db: PumpiDB, measure: Omit<FlexMeasure, 'id' | 'at'>, at = new Date()): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const all = (await db.settings.get('main'))?.flexMeasures ?? []
    const entry: FlexMeasure = { ...measure, id: crypto.randomUUID(), at: at.toISOString() }
    if (!entry.note?.trim()) delete entry.note
    await db.settings.update('main', { flexMeasures: [...all, entry] })
  })
}

export async function deleteFlexMeasure(db: PumpiDB, id: string): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const all = (await db.settings.get('main'))?.flexMeasures ?? []
    await db.settings.update('main', { flexMeasures: all.filter((m) => m.id !== id) })
  })
}

/** Eine Voraussetzung eines Ziels abhaken oder den Haken zurücknehmen. */
export async function toggleFlexCheck(db: PumpiDB, goalId: string, needId: string): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const checks = (await db.settings.get('main'))?.flexChecks ?? {}
    const mine = checks[goalId] ?? []
    await db.settings.update('main', { flexChecks: { ...checks, [goalId]: mine.includes(needId) ? mine.filter((n) => n !== needId) : [...mine, needId] } })
  })
}

/** Eine Übung oder ein Bewegungsmuster sperren bzw. wieder freigeben. */
export async function toggleFlexLock(db: PumpiDB, kind: 'exercises' | 'patterns' | 'noGear', id: string, on?: boolean): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const locks = (await db.settings.get('main'))?.flexLocks ?? { exercises: [], patterns: [] }
    const list = locks[kind] ?? []
    const has = list.includes(id)
    const want = on ?? !has
    if (want === has) return
    await db.settings.update('main', { flexLocks: { ...locks, [kind]: want ? [...list, id] : list.filter((x) => x !== id) } })
  })
}

export async function setFlexLevel(db: PumpiDB, patch: { experience?: FlexExperience; condition?: FlexCondition }): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const level = (await db.settings.get('main'))?.flexLevel ?? {}
    await db.settings.update('main', { flexLevel: { ...level, ...patch } })
  })
}

export async function addFlexPhoto(db: PumpiDB, goalId: string, dataUrl: string, at = new Date()): Promise<void> {
  const photo: FlexPhoto = { id: crypto.randomUUID(), goalId, at: at.toISOString(), dataUrl }
  await db.flexPhotos.add(photo)
}

export async function deleteFlexPhoto(db: PumpiDB, id: string): Promise<void> {
  await db.flexPhotos.delete(id)
}

/** Legt ein leeres eigenes Flexibility-Workout an (für den Editor). */
export async function createFlexWorkout(db: PumpiDB, name = 'Mein Workout'): Promise<WorkoutTemplate> {
  const t: WorkoutTemplate = { id: crypto.randomUUID(), name, location: 'home', isStandard: false, preference: 'neutral', source: 'user', sport: 'stretching', flexKind: 'aktiv', exercises: [] }
  await db.templates.add(t)
  return t
}

/** Speichert die Übungen eines eigenen Flexibility-Workouts. Die mitgelieferten lassen sich so nicht ändern. */
export async function saveFlexWorkout(db: PumpiDB, id: string, patch: { name?: string; flexKind?: 'intensiv' | 'aktiv'; exercises?: TemplateExercise[] }): Promise<void> {
  await db.transaction('rw', db.templates, async () => {
    const t = await db.templates.get(id)
    if (!t || t.source !== 'user' || t.sport !== 'stretching') return
    const clean: typeof patch = { ...patch }
    if (clean.name !== undefined && !clean.name.trim()) delete clean.name
    await db.templates.update(id, clean)
  })
}
