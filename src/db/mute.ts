import type { PumpiDB } from './schema.ts'

/**
 * Wählt eine Übung ab oder holt sie zurück. `value`: `MUTE_ALWAYS`, ein Ende als ISO-Zeitpunkt (`muteUntil`)
 * oder `undefined` für „wieder vorschlagen".
 */
export async function setExerciseMute(db: PumpiDB, exerciseId: string, value: string | undefined): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const mutes = { ...((await db.settings.get('main'))?.exerciseMutes ?? {}) }
    if (value) mutes[exerciseId] = value
    else delete mutes[exerciseId]
    await db.settings.update('main', { exerciseMutes: mutes })
  })
}
