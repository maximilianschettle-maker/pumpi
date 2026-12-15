import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { SEED_EXERCISES } from '../seed/exercises.ts'
import { PumpiDB } from './schema.ts'
import { ensureSeeded, syncSeedExercises } from './seed.ts'

describe('Startbestand nachziehen', () => {
  it('ergänzt fehlende Übungen und lässt vorhandene unverändert', async () => {
    const db = new PumpiDB('seed-sync-1')
    await ensureSeeded(db)
    await db.exercises.delete('reverse-snow-angels')
    await db.exercises.update('wandsitzen', { name: 'Mein Wandsitzen' })
    expect(await syncSeedExercises(db)).toBe(1)
    expect(await db.exercises.count()).toBe(SEED_EXERCISES.length)
    expect((await db.exercises.get('wandsitzen'))?.name).toBe('Mein Wandsitzen')
    expect(await syncSeedExercises(db)).toBe(0)
  })

  it('tut in einer leeren Datenbank nichts', async () => {
    const db = new PumpiDB('seed-sync-2')
    expect(await syncSeedExercises(db)).toBe(0)
    expect(await db.exercises.count()).toBe(0)
  })

  it('startet neutral: leere Woche, kein Workout an einen Wochentag gebunden, Ziele gleich verteilt', async () => {
    const db = new PumpiDB('seed-neutral')
    await ensureSeeded(db)
    expect((await db.availabilityTemplates.get('standard'))?.slots).toEqual([])
    const templates = await db.templates.toArray()
    expect(templates.length).toBeGreaterThan(5)
    expect(templates.some((t) => t.isStandard || t.preferredSlot || t.standardPos !== undefined)).toBe(false)
    expect(templates.every((t) => t.preference === 'neutral')).toBe(true)
    const targets = await db.targets.toArray()
    for (const id of ['ruecken', 'brust', 'quads', 'hamstrings', 'glutes']) expect(targets.find((t) => t.id === id)?.targetMin).toBe(8)
  })
})
