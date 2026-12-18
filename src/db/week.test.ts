import { EXAMPLE_AVAILABILITY } from '../seed/example.ts'
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { PumpiDB } from './schema.ts'
import { ensureSeeded } from './seed.ts'
import { skipToday, unskipToday } from './sessions.ts'
import { addSlot, adjustSlot, cancelSlot, deleteSlot, ensureWeek, optimizeWeek, pinSlot, resetWeek, saveStandardPlan, saveWeekAsDefault, uncancelSlot, updateSlot } from './week.ts'

const monday = new Date(2026, 11, 14)
const key = '2026-12-14'
let db: PumpiDB
let n = 0

beforeEach(async () => {
  db = new PumpiDB(`week-test-${n++}`)
  await ensureSeeded(db)
  // die Tests arbeiten mit einer konkreten Beispielwoche; die App selbst startet mit einer leeren
  await db.availabilityTemplates.put(EXAMPLE_AVAILABILITY)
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

  it('Anpassung eines Termins: bleibt gespeichert, fällt mit „unverändert", neuer Vorlage oder Ortswechsel weg', async () => {
    await ensureWeek(db, monday)
    const [mo] = await week()
    const template = { ...(await db.templates.get('std-1'))!, adapted: [{ from: 'x' }] }
    const original = template.exercises
    const fewer = original.slice(1)
    await adjustSlot(db, mo.id, template, original, fewer)
    const saved = (await db.slots.get(mo.id))!.custom!
    expect(saved.template.exercises).toEqual(fewer)
    expect(saved.original).toEqual(original)
    expect(saved.template.adapted).toBeUndefined()
    // die Vorlage selbst bleibt unberührt
    expect((await db.templates.get('std-1'))!.exercises).toEqual(original)
    await adjustSlot(db, mo.id, template, original, [...original])
    expect((await db.slots.get(mo.id))!.custom).toBeUndefined()
    await adjustSlot(db, mo.id, template, original, fewer)
    await pinSlot(db, mo.id, 'std-3')
    expect((await db.slots.get(mo.id))!.custom).toBeUndefined()
    await adjustSlot(db, mo.id, template, original, fewer)
    const now = (await db.slots.get(mo.id))!
    await updateSlot(db, now, { start: new Date(now.start), location: now.location, maxMinutes: 30 })
    expect((await db.slots.get(mo.id))!.custom).toBeDefined()
    await updateSlot(db, (await db.slots.get(mo.id))!, { start: new Date(now.start), location: 'home', maxMinutes: 30 })
    expect((await db.slots.get(mo.id))!.custom).toBeUndefined()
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

  it('Standardplan frei zusammenstellen: Workouts, freie Termine und andere Sportarten', async () => {
    await ensureWeek(db, monday)
    const now = new Date(2026, 11, 16, 12) // Mittwoch
    await saveStandardPlan(
      db,
      [
        { weekday: 6, time: '10:00', location: 'gym', maxMinutes: 60, templateId: 'std-3' },
        { weekday: 2, time: '19:00', location: 'home', maxMinutes: 60, sport: 'pole' },
        { weekday: 4, time: '07:00', location: 'gym', maxMinutes: 40, templateId: 'std-1' },
        { weekday: 5, time: '18:00', location: 'home', maxMinutes: 20 },
        { weekday: 7, time: '09:00', location: 'home', maxMinutes: 15, sport: 'stretching' },
      ],
      now,
    )
    const templates = await db.templates.toArray()
    const standard = templates.filter((t) => t.isStandard).sort((a, b) => a.standardPos! - b.standardPos!)
    expect(standard.map((t) => [t.id, t.standardPos, t.preferredSlot])).toEqual([
      ['std-1', 1, { weekday: 4, daypart: 'morning' }],
      ['std-3', 2, { weekday: 6, daypart: 'morning' }],
    ])
    expect(templates.find((t) => t.id === 'std-2')!.preferredSlot).toBeUndefined()
    expect((await db.settings.get('main'))!.standardCustom).toBe(true)
    // laufende Woche: Montag und Dienstag bleiben, ab Mittwoch gilt der neue Plan
    const shape = (list: Awaited<ReturnType<typeof week>>) => list.map((s) => [new Date(s.start).getDay(), s.sport ?? s.assignedTemplateId ?? 'frei'])
    expect(shape(await week())).toEqual([[1, 'frei'], [2, 'frei'], [4, 'std-1'], [5, 'frei'], [6, 'std-3'], [0, 'stretching']])
    // nächste Woche und jede neue Woche: der ganze Plan
    const full = [[2, 'pole'], [4, 'std-1'], [5, 'frei'], [6, 'std-3'], [0, 'stretching']]
    await ensureWeek(db, new Date(2026, 11, 21))
    expect(shape(await db.slots.where('weekStart').equals('2026-12-21').sortBy('start'))).toEqual(full)
    await ensureWeek(db, new Date(2026, 11, 28))
    expect(shape(await db.slots.where('weekStart').equals('2026-12-28').sortBy('start'))).toEqual(full)
  })
})

describe('Workouts neu vorschlagen', () => {
  it('merkt die Woche, gibt selbst gewählte Workouts der offenen Termine frei und lässt sich zurücknehmen', async () => {
    await ensureWeek(db, monday)
    const [first, second] = await week()
    await pinSlot(db, first.id, 'std-3')
    await pinSlot(db, second.id, 'std-2')
    await db.settings.update('main', { goalWeeks: ['2026-12-07'] })

    await optimizeWeek(db, key, true, [first.id])
    // die vergangene Woche fällt aus der Liste, der nicht mitgegebene Termin behält seine Wahl
    expect((await db.settings.get('main'))!.goalWeeks).toEqual([key])
    expect((await db.slots.get(first.id))!.assignedTemplateId).toBeUndefined()
    expect((await db.slots.get(second.id))!.assignedTemplateId).toBe('std-2')

    await optimizeWeek(db, key, false)
    expect((await db.settings.get('main'))!.goalWeeks).toEqual([])
  })
})
