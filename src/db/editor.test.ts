import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { SEED_EXERCISE_BY_ID } from '../seed/exercises.ts'
import type { MuscleId } from '../types.ts'
import { deleteBodyWeight, saveBodyWeight } from './bodyWeight.ts'
import { logsToCsv } from './csv.ts'
import { deleteExercise, saveExercise, type ExerciseInput } from './exercises.ts'
import { PumpiDB } from './schema.ts'
import { ensureSeeded } from './seed.ts'
import { finishSession, logSet, startSession } from './sessions.ts'
import { addTemplateExercise, createTemplate, deleteTemplate, duplicateTemplate, renameTemplate } from './templates.ts'

let n = 0
let db: PumpiDB
beforeEach(async () => {
  db = new PumpiDB(`editor-${n++}`)
  await ensureSeeded(db)
})

const input: ExerciseInput = {
  name: '  Ring-Dips ',
  primaryMuscles: ['brust', 'trizeps'] as MuscleId[],
  secondaryMuscles: ['trizeps', 'schulter_vorne'] as MuscleId[],
  locations: ['home'],
  equipment: 'bodyweight',
  type: 'compound',
  repMin: 6,
  repMax: 4,
  minutesPerSet: 0,
  isStaple: false,
  unit: 'reps',
}

describe('Eigene Übungen', () => {
  it('anlegen, ändern, löschen; Startbestand bleibt geschützt', async () => {
    const ex = (await saveExercise(db, input))!
    expect(ex).toMatchObject({ name: 'Ring-Dips', source: 'user', secondaryMuscles: ['schulter_vorne'], repMin: 6, repMax: 6, minutesPerSet: 2.5 })
    expect((await saveExercise(db, { ...input, name: 'Ring-Dips tief' }, ex.id))!.name).toBe('Ring-Dips tief')
    expect(await saveExercise(db, { ...input, name: '' })).toBeUndefined()
    expect(await saveExercise(db, input, 'bankdruecken-langhantel')).toBeUndefined()
    expect((await deleteExercise(db, 'bankdruecken-langhantel')).deleted).toBe(false)

    const t = await createTemplate(db, { name: 'Ringe', location: 'home', exercises: [] })
    await addTemplateExercise(db, t.id, ex)
    expect(await deleteExercise(db, ex.id)).toEqual({ deleted: false, usedIn: ['Ringe'] })
    await deleteTemplate(db, t.id)
    expect((await deleteExercise(db, ex.id)).deleted).toBe(true)
  })
})

describe('Eigene Workouts', () => {
  it('anlegen, duplizieren, umbenennen, löschen', async () => {
    const copy = (await duplicateTemplate(db, 'std-1'))!
    expect(copy).toMatchObject({ name: 'Oberkörper komplett (Kopie)', isStandard: false, source: 'user', location: 'gym' })
    expect(copy.exercises).toHaveLength((await db.templates.get('std-1'))!.exercises.length)
    await renameTemplate(db, copy.id, ' Oberkörper B ')
    expect((await db.templates.get(copy.id))!.name).toBe('Oberkörper B')

    await db.slots.add({ id: 's1', weekStart: '2026-12-07', start: '2026-12-11T06:00:00.000Z', location: 'gym', maxMinutes: 40, status: 'planned', assignedTemplateId: copy.id })
    expect(await deleteTemplate(db, copy.id)).toBe(true)
    expect((await db.slots.get('s1'))!.assignedTemplateId).toBeUndefined()
    // was fest im Standardplan steht, lässt sich nicht löschen
    await db.templates.update('std-1', { isStandard: true })
    expect(await deleteTemplate(db, 'std-1')).toBe(false)
  })
})

describe('CSV und Körpergewicht', () => {
  it('exportiert Sätze mit Semikolon und Dezimalkomma', async () => {
    const s = await startSession(db, (await db.templates.get('std-3'))!, SEED_EXERCISE_BY_ID, new Date(2026, 11, 9, 7, 0))
    await logSet(db, s, s.plannedExercises[0].exerciseId, 1, { weightKg: 82.5, reps: 6 }, new Date(2026, 11, 9, 7, 5))
    await finishSession(db, s.id, new Date(2026, 11, 9, 7, 40))
    const csv = logsToCsv(await db.setLogs.toArray(), await db.sessions.toArray(), SEED_EXERCISE_BY_ID)
    const lines = csv.split('\r\n')
    expect(lines[0].startsWith('﻿Datum;Uhrzeit;Workout')).toBe(true)
    expect(lines[1]).toBe('2026-12-09;07:05;Beine + Drücken;Gym;Kniebeuge (Langhantel);1;82,5;6;Wdh;;;')
  })

  it('ein Körpergewicht pro Tag', async () => {
    await saveBodyWeight(db, 81.26, new Date(2026, 11, 9, 7))
    await saveBodyWeight(db, 80.9, new Date(2026, 11, 9, 20))
    await saveBodyWeight(db, 0, new Date(2026, 11, 10, 7))
    const all = await db.bodyWeights.toArray()
    expect(all.map((b) => b.kg)).toEqual([80.9])
    await deleteBodyWeight(db, all[0].id)
    expect(await db.bodyWeights.count()).toBe(0)
  })
})
