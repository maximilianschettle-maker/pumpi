import { addDays, dayKey, slotDate, startOfDay, timeOf, isoWeekday } from '../engine/time.ts'
import type { Location, SkipReason, Slot, SportId } from '../types.ts'
import type { PumpiDB } from './schema.ts'

/** Legt die Termine einer Woche aus der Standard-Verfügbarkeit an, genau einmal je Woche. */
export async function ensureWeek(db: PumpiDB, weekStart: Date): Promise<void> {
  const key = dayKey(weekStart)
  await db.transaction('rw', db.slots, db.settings, db.availabilityTemplates, async () => {
    const settings = await db.settings.get('main')
    if (!settings || settings.initializedWeeks?.includes(key)) return
    await createFromDefault(db, weekStart)
    await db.settings.update('main', { initializedWeeks: [...(settings.initializedWeeks ?? []), key].slice(-12) })
  })
}

async function createFromDefault(db: PumpiDB, weekStart: Date, notBefore?: Date): Promise<void> {
  const key = dayKey(weekStart)
  const template = (await db.availabilityTemplates.toArray()).find((a) => a.isDefault)
  const slots: Slot[] = (template?.slots ?? []).map((s) => ({
    id: crypto.randomUUID(),
    weekStart: key,
    start: slotDate(weekStart, s.weekday, s.time).toISOString(),
    location: s.location,
    maxMinutes: s.maxMinutes,
    status: 'planned',
    ...(s.sport ? { sport: s.sport } : {}),
  }))
  await db.slots.bulkAdd(notBefore ? slots.filter((s) => s.start >= notBefore.toISOString()) : slots)
}

export interface SlotInput {
  /** fester Termin einer Einheiten-Sportart; fehlt bei Trainingsterminen */
  sport?: SportId
  start: Date
  location: Location
  maxMinutes: number
}

export async function addSlot(db: PumpiDB, weekStart: Date, input: SlotInput): Promise<void> {
  await db.slots.add({
    id: crypto.randomUUID(),
    weekStart: dayKey(weekStart),
    start: input.start.toISOString(),
    location: input.location,
    maxMinutes: input.maxMinutes,
    status: 'planned',
    ...(input.sport ? { sport: input.sport } : {}),
  })
}

/** Ändert Zeit, Ort oder Dauer. Eine selbst gewählte Vorlage fällt weg, wenn der Ort wechselt. */
export async function updateSlot(db: PumpiDB, slot: Slot, input: SlotInput): Promise<void> {
  await db.slots.update(slot.id, {
    start: input.start.toISOString(),
    location: input.location,
    maxMinutes: input.maxMinutes,
    assignedTemplateId: input.location === slot.location && !input.sport ? slot.assignedTemplateId : undefined,
    sport: input.sport,
  })
}

export async function deleteSlot(db: PumpiDB, id: string): Promise<void> {
  await db.transaction('rw', db.slots, db.skipEvents, async () => {
    await db.slots.delete(id)
    await db.skipEvents.filter((s) => s.slotId === id).delete()
  })
}

/** Legt eine Vorlage für den Termin fest; ohne Vorlage plant die App wieder selbst. */
export async function pinSlot(db: PumpiDB, id: string, templateId: string | undefined): Promise<void> {
  await db.slots.update(id, { assignedTemplateId: templateId })
}

/** Eigener Name für das Workout an diesem Termin. Leer: wieder der Name der Vorlage. */
export async function renameSlot(db: PumpiDB, id: string, name: string): Promise<void> {
  await db.slots.update(id, { customName: name.trim().slice(0, 40) || undefined })
}

/** Sagt einen Termin ab. Die restliche Woche wird daraufhin neu belegt. */
export async function cancelSlot(db: PumpiDB, slot: Slot, reason: SkipReason, plannedTemplateId?: string): Promise<void> {
  await db.skipEvents.add({ id: crypto.randomUUID(), date: slot.start, slotId: slot.id, plannedTemplateId, reason })
}

/** Nimmt die Absage zurück, auch ein „Heute auslassen" vom selben Tag. */
export async function uncancelSlot(db: PumpiDB, slot: Slot): Promise<void> {
  const day = dayKey(new Date(slot.start))
  await db.skipEvents.filter((s) => s.slotId === slot.id || (!s.slotId && dayKey(new Date(s.date)) === day)).delete()
}

/** Macht die Termine dieser Woche zur Standardwoche für alle künftigen Wochen. */
export async function saveWeekAsDefault(db: PumpiDB, weekStart: Date): Promise<void> {
  await db.transaction('rw', db.slots, db.availabilityTemplates, async () => {
    const slots = await db.slots.where('weekStart').equals(dayKey(weekStart)).sortBy('start')
    const template = (await db.availabilityTemplates.toArray()).find((a) => a.isDefault)
    const mapped = slots.map((s) => {
      const d = new Date(s.start)
      return { weekday: isoWeekday(d), time: timeOf(d), location: s.location, maxMinutes: s.maxMinutes, ...(s.sport ? { sport: s.sport } : {}) }
    })
    await db.availabilityTemplates.put({ id: template?.id ?? 'standard', name: template?.name ?? 'Standardwoche', isDefault: true, slots: mapped })
  })
}

/** Setzt die Woche auf die Standardwoche zurück. Vergangene Tage bleiben, wie sie sind. */
export async function resetWeek(db: PumpiDB, weekStart: Date, now = new Date()): Promise<void> {
  await db.transaction('rw', db.slots, db.skipEvents, db.availabilityTemplates, async () => {
    const today = startOfDay(now)
    const from = today.toISOString()
    const end = addDays(weekStart, 7).toISOString()
    const old = (await db.slots.where('weekStart').equals(dayKey(weekStart)).toArray()).filter((s) => s.start >= from)
    await db.slots.bulkDelete(old.map((s) => s.id))
    await db.skipEvents.filter((s) => s.date >= from && s.date < end).delete()
    await createFromDefault(db, weekStart, today)
  })
}
