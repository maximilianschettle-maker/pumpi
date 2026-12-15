import { EXAMPLE_AVAILABILITY } from '../seed/example.ts'
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { SEED_EXERCISE_BY_ID } from '../seed/exercises.ts'
import { STANDARD_TEMPLATES } from '../seed/templates.seed.ts'
import { addDays, weekStartOf } from '../engine/time.ts'
import type { Tip } from '../types.ts'
import { PumpiDB } from './schema.ts'
import { ensureSeeded } from './seed.ts'
import { finishSession, logSet, startSession } from './sessions.ts'
import { acceptTip, dismissTip, ensureTip } from './tips.ts'
import { ensureWeek } from './week.ts'

let n = 0
let db: PumpiDB
const NOW = new Date(2026, 11, 16, 12)

beforeEach(async () => {
  db = new PumpiDB(`tips-${n++}`)
  await ensureSeeded(db)
  // die Tests arbeiten mit einer konkreten Beispielwoche; die App selbst startet mit einer leeren
  await db.availabilityTemplates.put(EXAMPLE_AVAILABILITY)
})

async function trainAt(date: Date, templateIndex = 0) {
  const s = await startSession(db, STANDARD_TEMPLATES[templateIndex], SEED_EXERCISE_BY_ID, date)
  await logSet(db, s, s.plannedExercises[0].exerciseId, 1, { weightKg: 50, reps: 8 }, date)
  await finishSession(db, s.id, new Date(date.getTime() + 30 * 60_000))
  return s
}

describe('Deload', () => {
  it('beginnt nach dem letzten Training des Blocks; Deload-Trainings haben 1 Satz und zählen nicht für den Block', async () => {
    await db.settings.update('main', { blockLengthSessions: 2 })
    await trainAt(addDays(NOW, -2))
    expect((await db.settings.get('main'))!.deloadUntil).toBeUndefined()
    await trainAt(addDays(NOW, -1))
    const settings = (await db.settings.get('main'))!
    expect(settings.deloadForBlock).toBe(1)
    expect(new Date(settings.deloadUntil!) > NOW).toBe(true)

    const deload = await trainAt(NOW)
    expect(deload.isDeload).toBe(true)
    expect(deload.blockNo).toBe(2)
    expect(deload.plannedExercises.every((p) => p.sets === 1)).toBe(true)
    expect((await db.setLogs.where('sessionId').equals(deload.id).first())!.isDeload).toBe(true)

    // nach der Deload-Woche: normales Training, erstes im neuen Block
    const next = await startSession(db, STANDARD_TEMPLATES[0], SEED_EXERCISE_BY_ID, addDays(NOW, 9))
    expect(next.isDeload).toBe(false)
    expect(next.blockNo).toBe(2)
    expect(next.plannedExercises[0].sets).toBe(STANDARD_TEMPLATES[0].exercises[0].sets)
  })
})

describe('Tipps übernehmen', () => {
  const tip = (type: string, data: Record<string, string>): Tip => ({ id: 't1', date: NOW.toISOString(), type, key: type, text: 'x', data, status: 'open' })

  it('Übungstausch ändert alle Vorlagen mit der Übung', async () => {
    const t = tip('swap', { exerciseId: 'seitheben-kurzhantel', replacementId: 'seitheben-am-kabel' })
    expect(SEED_EXERCISE_BY_ID.has('seitheben-am-kabel')).toBe(true)
    await db.tips.add(t)
    await acceptTip(db, t, NOW)
    const templates = await db.templates.toArray()
    expect(templates.some((x) => x.location === 'gym' && x.exercises.some((te) => te.exerciseId === 'seitheben-kurzhantel'))).toBe(false)
    expect(templates.filter((x) => x.exercises.some((te) => te.exerciseId === 'seitheben-am-kabel')).length).toBeGreaterThanOrEqual(2)
    expect((await db.tips.get('t1'))!.status).toBe('accepted')
  })

  it('Termin kürzen ändert die Standardwoche und die kommenden Termine', async () => {
    await ensureWeek(db, weekStartOf(NOW))
    const t = tip('skip', { weekday: '4', time: '19:00', location: 'home', minutes: '15' })
    await db.tips.add(t)
    expect(await acceptTip(db, t, NOW)).toBe('/woche')
    const standard = (await db.availabilityTemplates.toArray())[0]
    expect(standard.slots.find((s) => s.weekday === 4)!.maxMinutes).toBe(15)
    expect(standard.slots.find((s) => s.weekday === 2)!.maxMinutes).toBe(20)
    const thursday = (await db.slots.toArray()).find((s) => new Date(s.start).getDay() === 4)!
    expect(thursday.maxMinutes).toBe(15)
  })

  it('Vorlage kommt auf den nächsten passenden offenen Termin', async () => {
    await ensureWeek(db, weekStartOf(NOW))
    const t = tip('variety', { templateId: 'std-3' })
    await db.tips.add(t)
    expect(await acceptTip(db, t, NOW)).toBe('/woche')
    const pinned = (await db.slots.toArray()).filter((s) => s.assignedTemplateId === 'std-3')
    expect(pinned).toHaveLength(1)
    expect(pinned[0].location).toBe('gym')
    expect(new Date(pinned[0].start).getDay()).toBe(3) // heute, Mittwoch
  })

  it('ensureTip legt keinen zweiten an und Ablehnen schließt ihn', async () => {
    await db.tips.add(tip('variety', {}))
    expect((await ensureTip(db, NOW))!.id).toBe('t1')
    await dismissTip(db, 't1')
    expect(await ensureTip(db, NOW)).toBeUndefined()
    expect(await db.tips.count()).toBe(1)
  })
})
