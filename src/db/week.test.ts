import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { PumpiDB } from './schema.ts'
import { ensureSeeded } from './seed.ts'
import { skipToday, unskipToday } from './sessions.ts'
import { addSlot, cancelSlot, deleteSlot, ensureWeek, pinSlot, resetWeek, saveWeekAsDefault, uncancelSlot, updateSlot } from './week.ts'

const monday = new Date(2026, 11, 14)
const key = '2026-12-14'
let db: PumpiDB
let n = 0

beforeEach(async () => {
  db = new PumpiDB(`week-test-${n++}`)
  await ensureSeeded(db)
})

const week = () => db.slots.where('weekStart').equals(key).sortBy('start')

describe('Wochen-Termine', () => {
  it('legt die Standardwoche genau einmal an, auch wenn Termine gelöscht wurden', async () => {
    await ensureWeek(db, monday)
    await ensureWeek(db, monday)
    const slots = await week()
    expect(slots.map((s) => [new Date(s.start).getDay(), new Date(s.start).getHours(), s.location, s.maxMinutes])).toEqual([
      [1, 7, 'gym', 40],
      [2, 19, 'home', 20],
      [3, 7, 'gym', 40],
      [4, 19, 'home', 20],
      [5, 7, 'gym', 40],
    ])
    for (const s of slots) await deleteSlot(db, s.id)
    await ensureWeek(db, monday)
    expect(await week()).toHaveLength(0)
  })

  it('ändern, festlegen, absagen und zurücknehmen', async () => {
    await ensureWeek(db, monday)
    const [mo, di] = await week()
    await pinSlot(db, mo.id, 'std-3')
    await updateSlot(db, { ...mo, assignedTemplateId: 'std-3' }, { start: new Date(2026, 11, 14, 18), location: 'home', maxMinutes: 25 })
    const changed = (await db.slots.get(mo.id))!
    expect(changed).toMatchObject({ location: 'home', maxMinutes: 25 })
    expect(changed.assignedTemplateId).toBeUndefined()
    await cancelSlot(db, di, 'arbeit', 'std-2')
    expect(await db.skipEvents.toArray()).toMatchObject([{ slotId: di.id, reason: 'arbeit', plannedTemplateId: 'std-2', date: di.start }])
    // „Heute auslassen" am Montag zurückzunehmen lässt die Absage vom Dienstag stehen
    await skipToday(db, 'muede', undefined, new Date(2026, 11, 14, 6))
    await unskipToday(db, new Date(2026, 11, 14, 9))
    expect(await db.skipEvents.count()).toBe(1)
    await uncancelSlot(db, di)
    expect(await db.skipEvents.count()).toBe(0)
  })

  it('Woche als Standard speichern und zurücksetzen', async () => {
    await ensureWeek(db, monday)
    const slots = await week()
    await deleteSlot(db, slots[4].id)
    await addSlot(db, monday, { start: new Date(2026, 11, 19, 10, 30), location: 'gym', maxMinutes: 60 })
    await saveWeekAsDefault(db, monday)
    const template = (await db.availabilityTemplates.toArray()).find((a) => a.isDefault)!
    expect(template.slots).toHaveLength(5)
    expect(template.slots[4]).toEqual({ weekday: 6, time: '10:30', location: 'gym', maxMinutes: 60 })

    // Mittwochmittag zurücksetzen: Montag und Dienstag bleiben, ab Mittwoch gilt wieder der Standard
    await addSlot(db, monday, { start: new Date(2026, 11, 17, 6), location: 'gym', maxMinutes: 30 })
    await resetWeek(db, monday, new Date(2026, 11, 16, 12))
    expect((await week()).map((s) => new Date(s.start).getDay())).toEqual([1, 2, 3, 4, 6])
  })
})
