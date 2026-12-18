import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { SEED_EXERCISES } from '../seed/exercises.ts'
import { PumpiDB } from './schema.ts'
import { ensureSeeded, syncSeedExercises, syncTemplateNames, syncUpperBodyTemplate } from './seed.ts'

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

describe('Beinbeuger aus „Oberkörper komplett"', () => {
  const ids = async (db: PumpiDB, id: string) => (await db.templates.get(id))!.exercises.map((e) => e.exerciseId)

  it('alter Stand: Beinbeuger zieht nach „Beine + Ziehen" um, Trizepsdrücken übernimmt den Supersatz', async () => {
    const db = new PumpiDB('seed-upper-1')
    await ensureSeeded(db)
    // Stand vor dem 18.12.2026 herstellen
    const upper = (await db.templates.get('std-1'))!
    await db.templates.update('std-1', { exercises: upper.exercises.map((e) => (e.exerciseId === 'trizepsdruecken-am-kabel' ? { ...e, exerciseId: 'beinbeuger-sitzend' } : e)) })
    const legs = (await db.templates.get('std-5'))!
    await db.templates.update('std-5', { exercises: legs.exercises.filter((e) => e.exerciseId !== 'beinbeuger-sitzend') })

    expect(await syncUpperBodyTemplate(db)).toBe(true)
    expect(await ids(db, 'std-1')).toEqual(upper.exercises.map((e) => e.exerciseId))
    expect((await db.templates.get('std-1'))!.exercises[6]).toMatchObject({ exerciseId: 'trizepsdruecken-am-kabel', supersetGroup: 'D', sets: 2 })
    expect(await ids(db, 'std-5')).toEqual(legs.exercises.map((e) => e.exerciseId))
    expect((await db.templates.get('std-5'))!.exercises.find((e) => e.exerciseId === 'beinbeuger-sitzend')?.supersetGroup).toBeUndefined()
  })

  it('läuft nur einmal: wer den Beinbeuger danach wieder einträgt, behält ihn', async () => {
    const db = new PumpiDB('seed-upper-2')
    await ensureSeeded(db)
    expect(await syncUpperBodyTemplate(db)).toBe(false)
    const upper = (await db.templates.get('std-1'))!
    const again = upper.exercises.map((e) => (e.exerciseId === 'trizepsdruecken-am-kabel' ? { ...e, exerciseId: 'beinbeuger-sitzend' } : e))
    await db.templates.update('std-1', { exercises: again })
    expect(await syncUpperBodyTemplate(db)).toBe(false)
    expect(await ids(db, 'std-1')).toContain('beinbeuger-sitzend')
  })
})

describe('englische Namen für mitgelieferte Workouts', () => {
  it('benennt alte Namen einmalig um und lässt eigene Namen stehen', async () => {
    const db = new PumpiDB('seed-names')
    await ensureSeeded(db)
    await db.templates.update('std-1', { name: 'Oberkörper komplett' })
    await db.templates.update('beine-home', { name: 'Beine Home' })
    await db.templates.update('std-5', { name: 'Mein Beintag' })
    expect(await syncTemplateNames(db)).toBe(2)
    expect((await db.templates.get('std-1'))?.name).toBe('Full Upper Body')
    expect((await db.templates.get('beine-home'))?.name).toBe('Legs Home')
    expect((await db.templates.get('std-5'))?.name).toBe('Mein Beintag')
    await db.templates.update('std-1', { name: 'Oberkörper komplett' })
    expect(await syncTemplateNames(db)).toBe(0)
  })
})
