import type { FlexCondition, FlexExperience, FlexMeasure } from '../types.ts'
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

export async function setFlexLevel(db: PumpiDB, patch: { experience?: FlexExperience; condition?: FlexCondition }): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const level = (await db.settings.get('main'))?.flexLevel ?? {}
    await db.settings.update('main', { flexLevel: { ...level, ...patch } })
  })
}
