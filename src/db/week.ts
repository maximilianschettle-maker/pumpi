import { addDays, dayKey, daypartOf, isoWeekday, slotDate, startOfDay, timeOf, weekStartOf } from '../engine/time.ts'
import type { AvailabilitySlot, Location, SkipReason, Slot, SportId, TemplateExercise, WorkoutTemplate } from '../types.ts'
import type { PumpiDB } from './schema.ts'

/** Legt die Termine einer Woche aus der Standard-Verfügbarkeit an, genau einmal je Woche. */
export async function ensureWeek(db: PumpiDB, weekStart: Date): Promise<void> {
  const key = dayKey(weekStart)
  await db.transaction('rw', db.slots, db.settings, db.availabilityTemplates, db.templates, async () => {
    const settings = await db.settings.get('main')
    if (!settings || settings.initializedWeeks?.includes(key)) return
    await createFromDefault(db, weekStart)
    await db.settings.update('main', { initializedWeeks: [...(settings.initializedWeeks ?? []), key].slice(-12) })
  })
}

async function createFromDefault(db: PumpiDB, weekStart: Date, notBefore?: Date): Promise<void> {
  const key = dayKey(weekStart)
  const template = (await db.availabilityTemplates.toArray()).find((a) => a.isDefault)
  const known = new Set(await db.templates.toCollection().primaryKeys())
  const slots: Slot[] = (template?.slots ?? []).map((s) => ({
    id: crypto.randomUUID(),
    weekStart: key,
    start: slotDate(weekStart, s.weekday, s.time).toISOString(),
    location: s.location,
    maxMinutes: s.maxMinutes,
    status: 'planned',
    ...(s.sport ? { sport: s.sport } : {}),
    ...(!s.sport && s.kind ? { kind: s.kind } : {}),
    // ein festes Workout gibt es für Trainingstermine und für Flexibility-Termine
    ...((!s.sport || s.sport === 'stretching') && s.templateId && known.has(s.templateId) ? { assignedTemplateId: s.templateId } : {}),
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

/** Ändert Zeit, Ort oder Dauer. Eine selbst gewählte Vorlage und eine Anpassung fallen weg, wenn der Ort wechselt. */
export async function updateSlot(db: PumpiDB, slot: Slot, input: SlotInput): Promise<void> {
  const keep = input.location === slot.location && !input.sport
  await db.slots.update(slot.id, {
    start: input.start.toISOString(),
    location: input.location,
    maxMinutes: input.maxMinutes,
    assignedTemplateId: keep ? slot.assignedTemplateId : undefined,
    custom: keep ? slot.custom : undefined,
    sport: input.sport,
  })
}

export async function deleteSlot(db: PumpiDB, id: string): Promise<void> {
  await db.transaction('rw', db.slots, db.skipEvents, async () => {
    await db.slots.delete(id)
    await db.skipEvents.filter((s) => s.slotId === id).delete()
  })
}

/** Legt eine Vorlage für den Termin fest; ohne Vorlage plant die App wieder selbst. Eine Anpassung des alten Workouts fällt weg. */
export async function pinSlot(db: PumpiDB, id: string, templateId: string | undefined): Promise<void> {
  await db.slots.update(id, { assignedTemplateId: templateId, custom: undefined })
}

/**
 * „Workouts neu vorschlagen": Die Woche wird rein nach den Zielen geplant (`Settings.goalWeeks`, engine/planner.ts).
 * Beim Einschalten fallen selbst gewählte und angepasste Workouts der mitgegebenen (offenen) Termine weg, damit der Planer frei ist.
 * Es bleiben nur die Einträge dieser und späterer Wochen gespeichert.
 */
export async function optimizeWeek(db: PumpiDB, weekStart: string, on: boolean, openSlotIds: string[] = []): Promise<void> {
  await db.transaction('rw', db.settings, db.slots, async () => {
    const settings = await db.settings.get('main')
    if (!settings) return
    const weeks = new Set((settings.goalWeeks ?? []).filter((w) => w >= weekStart))
    if (on) weeks.add(weekStart)
    else weeks.delete(weekStart)
    await db.settings.update('main', { goalWeeks: [...weeks].sort() })
    if (on) for (const id of openSlotIds) await db.slots.update(id, { assignedTemplateId: undefined, custom: undefined })
  })
}

/**
 * Merkt sich das Workout eines Termins in angepasster Form: Es gilt nur für diesen Termin und zählt
 * so in die Wochenplanung. Ohne Übungen (oder unverändert) gilt wieder die Vorlage.
 */
export async function adjustSlot(db: PumpiDB, id: string, template: WorkoutTemplate, original: TemplateExercise[], exercises: TemplateExercise[] | undefined): Promise<void> {
  if (!exercises || exercises === original || JSON.stringify(exercises) === JSON.stringify(original)) {
    await db.slots.update(id, { custom: undefined })
    return
  }
  // `adapted` und `tuned` sind Laufzeit-Hinweise und gehören nicht in die Datenbank
  const { adapted: _adapted, tuned: _tuned, ...rest } = template
  await db.slots.update(id, { custom: { template: { ...rest, exercises }, original } })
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
  await db.transaction('rw', db.slots, db.availabilityTemplates, db.settings, db.templates, async () => {
    const slots = await db.slots.where('weekStart').equals(dayKey(weekStart)).sortBy('start')
    const custom = (await db.settings.get('main'))?.standardCustom
    const mapped = slots.map((s): AvailabilitySlot => {
      const d = new Date(s.start)
      return {
        weekday: isoWeekday(d),
        time: timeOf(d),
        location: s.location,
        maxMinutes: s.maxMinutes,
        ...(s.sport ? { sport: s.sport } : {}),
        ...(!s.sport && s.kind ? { kind: s.kind } : {}),
        // selbst gewählte Workouts gehören nur dann zur Standardwoche, wenn der Plan selbst zusammengestellt ist
        ...(custom && !s.sport && s.assignedTemplateId ? { templateId: s.assignedTemplateId } : {}),
      }
    })
    await putDefault(db, mapped)
    if (custom) await syncStandardFlags(db, mapped)
  })
}

/** Setzt die Woche auf die Standardwoche zurück. Vergangene Tage bleiben, wie sie sind. */
export async function resetWeek(db: PumpiDB, weekStart: Date, now = new Date()): Promise<void> {
  await db.transaction('rw', db.slots, db.skipEvents, db.availabilityTemplates, db.templates, async () => {
    const today = startOfDay(now)
    const from = today.toISOString()
    const end = addDays(weekStart, 7).toISOString()
    const old = (await db.slots.where('weekStart').equals(dayKey(weekStart)).toArray()).filter((s) => s.start >= from)
    await db.slots.bulkDelete(old.map((s) => s.id))
    await db.skipEvents.filter((s) => s.date >= from && s.date < end).delete()
    await createFromDefault(db, weekStart, today)
  })
}

async function putDefault(db: PumpiDB, slots: AvailabilitySlot[]): Promise<void> {
  const template = (await db.availabilityTemplates.toArray()).find((a) => a.isDefault)
  await db.availabilityTemplates.put({ id: template?.id ?? 'standard', name: template?.name ?? 'Standardwoche', isDefault: true, slots })
}

/** Wochentag, dann Uhrzeit */
export function sortStandard<T extends Pick<AvailabilitySlot, 'weekday' | 'time'>>(slots: T[]): T[] {
  return [...slots].sort((a, b) => a.weekday - b.weekday || a.time.localeCompare(b.time))
}

/**
 * Zum Standardplan gehören genau die Workouts, die in der Standardwoche fest eingetragen sind:
 * Platz, Wochentag und Tageszeit der Vorlagen folgen den Einträgen.
 */
async function syncStandardFlags(db: PumpiDB, slots: AvailabilitySlot[]): Promise<void> {
  const fixed = sortStandard(slots.filter((s) => !s.sport && s.templateId))
  await db.templates.toCollection().modify((t) => {
    const pos = fixed.findIndex((s) => s.templateId === t.id)
    if (pos < 0) {
      t.isStandard = false
      delete t.standardPos
      delete t.preferredSlot
    } else {
      const s = fixed[pos]
      t.isStandard = true
      t.standardPos = pos + 1
      t.preferredSlot = { weekday: s.weekday, daypart: daypartOf(slotDate(new Date(2026, 0, 5), s.weekday, s.time)) }
    }
  })
}

/**
 * Speichert den selbst zusammengestellten Standardplan: Er gilt für alle neuen Wochen und ab heute
 * auch für die laufende und die nächste Woche. Vergangene Tage und geloggte Trainings bleiben.
 */
export async function saveStandardPlan(db: PumpiDB, slots: AvailabilitySlot[], now = new Date()): Promise<void> {
  const clean = sortStandard(slots).map((s): AvailabilitySlot => ({
    weekday: s.weekday,
    time: s.time,
    location: s.sport ? 'home' : s.location,
    maxMinutes: s.maxMinutes,
    ...(s.sport ? { sport: s.sport } : {}),
    ...(!s.sport && s.kind ? { kind: s.kind } : {}),
    ...((!s.sport || s.sport === 'stretching') && s.templateId ? { templateId: s.templateId } : {}),
  }))
  await db.transaction('rw', [db.slots, db.skipEvents, db.availabilityTemplates, db.templates, db.settings], async () => {
    await putDefault(db, clean)
    await syncStandardFlags(db, clean)
    const thisWeek = weekStartOf(now)
    // beide Wochen gelten damit als angelegt, sonst kämen ihre Termine beim nächsten Öffnen doppelt
    const weeks = [dayKey(thisWeek), dayKey(addDays(thisWeek, 7))]
    const done = (await db.settings.get('main'))?.initializedWeeks ?? []
    await db.settings.update('main', { standardCustom: true, initializedWeeks: [...done.filter((k) => !weeks.includes(k)), ...weeks].slice(-12) })
    await resetWeek(db, thisWeek, now)
    await resetWeek(db, addDays(thisWeek, 7), now)
  })
}
