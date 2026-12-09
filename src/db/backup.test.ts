import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { SEED_EXERCISES } from '../seed/exercises.ts'
import { SEED_TEMPLATES } from '../seed/templates.seed.ts'
import { exportBackup, importBackup, parseBackup } from './backup.ts'
import { PumpiDB } from './schema.ts'
import { ensureSeeded, resetToSeed } from './seed.ts'

let n = 0
let db: PumpiDB

beforeEach(async () => {
  db = new PumpiDB(`test-${n++}`)
  await ensureSeeded(db)
})

describe('Seed in die Datenbank', () => {
  it('legt Übungen, Vorlagen, Ziele und Einstellungen an', async () => {
    expect(await db.exercises.count()).toBe(SEED_EXERCISES.length)
    expect(await db.templates.count()).toBe(SEED_TEMPLATES.length)
    expect(await db.targets.count()).toBe(11)
    expect((await db.settings.get('main'))?.restSeconds).toBe(75)
  })

  it('überschreibt beim zweiten Aufruf nichts', async () => {
    await db.exercises.update('beinpresse', { name: 'Meine Beinpresse' })
    expect(await ensureSeeded(db)).toBe(false)
    expect((await db.exercises.get('beinpresse'))?.name).toBe('Meine Beinpresse')
  })
})

describe('Backup', () => {
  it('Export und Import stellen den Stand vollständig wieder her', async () => {
    await db.exercises.update('beinpresse', { name: 'Meine Beinpresse' })
    await db.bodyWeights.put({ id: 'w1', date: '2026-12-09', kg: 82.5 })
    const text = JSON.stringify(await exportBackup(db))

    await resetToSeed(db)
    expect(await db.bodyWeights.count()).toBe(0)

    const parsed = parseBackup(text)
    if (!parsed.ok) throw new Error(parsed.error)
    expect(parsed.counts.exercises).toBe(SEED_EXERCISES.length)
    await importBackup(db, parsed.backup)

    expect((await db.exercises.get('beinpresse'))?.name).toBe('Meine Beinpresse')
    expect(await db.bodyWeights.get('w1')).toEqual({ id: 'w1', date: '2026-12-09', kg: 82.5 })
    expect(await db.templates.count()).toBe(SEED_TEMPLATES.length)
  })

  it('lehnt fremde oder kaputte Dateien ab', () => {
    expect(parseBackup('kein json').ok).toBe(false)
    expect(parseBackup('{"app":"anders"}').ok).toBe(false)
    expect(parseBackup(JSON.stringify({ app: 'pumpi', format: 1, exportedAt: 'x', tables: {} })).ok).toBe(false)
  })
})
