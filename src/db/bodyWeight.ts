import { dayKey } from '../engine/time.ts'
import type { PumpiDB } from './schema.ts'

/** Trägt das Körpergewicht ein. Ein Wert pro Tag: ein zweiter Eintrag am selben Tag ersetzt den ersten. */
export async function saveBodyWeight(db: PumpiDB, kg: number, now = new Date()): Promise<void> {
  if (!(kg > 0) || kg > 400) return
  await db.bodyWeights.put({ id: dayKey(now), date: now.toISOString(), kg: Math.round(kg * 10) / 10 })
}

export async function deleteBodyWeight(db: PumpiDB, id: string): Promise<void> {
  await db.bodyWeights.delete(id)
}
