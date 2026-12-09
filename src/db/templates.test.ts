import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { SEED_EXERCISE_BY_ID } from '../seed/exercises.ts'
import { PumpiDB } from './schema.ts'
import { ensureSeeded } from './seed.ts'
import { addTemplateExercise, patchTemplateExercise, removeTemplateExercise, replaceTemplateExercise, setTemplatePreference } from './templates.ts'

let db: PumpiDB
let n = 0
beforeEach(async () => {
  db = new PumpiDB(`templates-test-${n++}`)
  await ensureSeeded(db)
})
const std3 = async () => (await db.templates.get('std-3'))!

describe('Vorlagen bearbeiten', () => {
  it('Sätze und Wiederholungen bleiben stimmig', async () => {
    await patchTemplateExercise(db, 'std-3', 'kniebeuge-langhantel', { sets: 3 })
    await patchTemplateExercise(db, 'std-3', 'kniebeuge-langhantel', { repMin: 10 })
    expect((await std3()).exercises[0]).toMatchObject({ sets: 3, repMin: 10, repMax: 10 })
    await patchTemplateExercise(db, 'std-3', 'kniebeuge-langhantel', { repMax: 6, sets: 0 })
    expect((await std3()).exercises[0]).toMatchObject({ sets: 1, repMin: 6, repMax: 6 })
  })

  it('tauschen behält Sätze und Supersatz, entfernen lässt die letzte Übung stehen', async () => {
    const before = await std3()
    const old = before.exercises[2]
    const replacement = SEED_EXERCISE_BY_ID.get('beinpresse')!
    await replaceTemplateExercise(db, 'std-3', old.exerciseId, replacement)
    const after = await std3()
    expect(after.exercises[2]).toMatchObject({ exerciseId: 'beinpresse', sets: old.sets, supersetGroup: old.supersetGroup, repMin: replacement.repMin })
    // schon enthaltene Übung: nichts passiert
    await replaceTemplateExercise(db, 'std-3', after.exercises[0].exerciseId, replacement)
    expect((await std3()).exercises[0].exerciseId).toBe(before.exercises[0].exerciseId)
    await addTemplateExercise(db, 'std-3', SEED_EXERCISE_BY_ID.get('face-pulls')!)
    expect((await std3()).exercises).toHaveLength(before.exercises.length + 1)
    for (const te of (await std3()).exercises) await removeTemplateExercise(db, 'std-3', te.exerciseId)
    expect((await std3()).exercises).toHaveLength(1)
    await setTemplatePreference(db, 'std-3', 'gern')
    expect((await std3()).preference).toBe('gern')
  })
})
