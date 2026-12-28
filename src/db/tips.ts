import { fitTemplates } from '../engine/fit.ts'
import { estimateMinutes } from '../engine/duration.ts'
import { nextTip } from '../engine/tips.ts'
import { addDays, isoWeekday, timeOf, weekStartOf } from '../engine/time.ts'
import { activeTemplates, profileOf } from '../sports/profile.ts'
import type { Tip } from '../types.ts'
import type { PumpiDB } from './schema.ts'
import { addTemplateExercise, replaceTemplateExercise } from './templates.ts'

/** Legt höchstens einen neuen Tipp pro Woche an. Gibt den offenen Tipp zurück, wenn es einen gibt. */
export async function ensureTip(db: PumpiDB, now = new Date()): Promise<Tip | undefined> {
  return db.transaction('rw', db.tables, async () => {
    const tips = await db.tips.toArray()
    const open = tips.find((t) => t.status === 'open')
    if (open) return open
    const settings = await db.settings.get('main')
    if (!settings) return undefined
    const since = addDays(weekStartOf(now), -70).toISOString()
    const draft = nextTip({
      now,
      settings,
      tips,
      exercises: new Map((await db.exercises.toArray()).map((e) => [e.id, e])),
      templates: fitTemplates(activeTemplates(await db.templates.toArray(), profileOf(settings), settings.standardCustom), await db.exercises.toArray(), settings),
      targets: await db.targets.toArray(),
      logs: await db.setLogs.toArray(),
      sessions: await db.sessions.where('status').anyOf('completed', 'aborted').toArray(),
      slots: await db.slots.where('start').above(since).toArray(),
      skips: await db.skipEvents.where('date').above(since).toArray(),
      availability: (await db.availabilityTemplates.toArray()).find((a) => a.isDefault),
    })
    if (!draft) return undefined
    const tip: Tip = { id: crypto.randomUUID(), date: now.toISOString(), status: 'open', ...draft }
    await db.tips.add(tip)
    return tip
  })
}

export async function dismissTip(db: PumpiDB, id: string): Promise<void> {
  await db.tips.update(id, { status: 'dismissed' })
}

/**
 * Übernimmt einen Tipp. Rückgabe: Seite, die danach am meisten Sinn ergibt.
 * - swap: Übung in allen Vorlagen tauschen
 * - direct: Isolationsübung für Bizeps oder Trizeps in die genannte Vorlage aufnehmen
 * - skip: Termin in der Standardwoche und in den kommenden Wochen kürzen
 * - weak, variety: Vorlage auf den nächsten passenden offenen Termin legen
 */
export async function acceptTip(db: PumpiDB, tip: Tip, now = new Date()): Promise<string | undefined> {
  const data = tip.data ?? {}
  let target: string | undefined
  if (tip.type === 'swap') {
    const replacement = await db.exercises.get(data.replacementId)
    if (replacement) {
      // Standardplan zuerst: dorthin führt danach der Link
      for (const t of (await db.templates.toArray()).sort((x, y) => Number(y.isStandard) - Number(x.isStandard) || (x.standardPos ?? 0) - (y.standardPos ?? 0))) {
        if (!t.exercises.some((te) => te.exerciseId === data.exerciseId) || !replacement.locations.includes(t.location)) continue
        await replaceTemplateExercise(db, t.id, data.exerciseId, replacement)
        target ??= `/vorlage/${t.id}`
      }
    }
  } else if (tip.type === 'skip') {
    const weekday = Number(data.weekday)
    const minutes = Number(data.minutes)
    await db.transaction('rw', db.availabilityTemplates, db.slots, async () => {
      const template = (await db.availabilityTemplates.toArray()).find((a) => a.isDefault)
      if (template) {
        await db.availabilityTemplates.update(template.id, {
          slots: template.slots.map((s) => (s.weekday === weekday && s.time === data.time && s.location === data.location ? { ...s, maxMinutes: minutes } : s)),
        })
      }
      const upcoming = await db.slots.where('start').above(now.toISOString()).toArray()
      for (const s of upcoming) {
        const start = new Date(s.start)
        if (isoWeekday(start) === weekday && timeOf(start) === data.time && s.location === data.location && s.maxMinutes > minutes) {
          await db.slots.update(s.id, { maxMinutes: minutes })
        }
      }
    })
    target = '/woche'
  } else if (tip.type === 'direct') {
    const exercise = await db.exercises.get(data.exerciseId)
    if (exercise) await addTemplateExercise(db, data.templateId, exercise)
    target = `/vorlage/${data.templateId}`
  } else if (data.templateId) {
    const template = await db.templates.get(data.templateId)
    target = `/vorlage/${data.templateId}`
    if (template) {
      const exercises = new Map((await db.exercises.toArray()).map((e) => [e.id, e]))
      const settings = await db.settings.get('main')
      const minutes = estimateMinutes(template, exercises, settings?.durationFactor ?? 1)
      const sessions = await db.sessions.toArray()
      const today = now.toDateString()
      const trainedToday = sessions.some((s) => new Date(s.startedAt).toDateString() === today)
      const from = trainedToday ? addDays(new Date(today), 1) : new Date(today)
      const cancelled = new Set((await db.skipEvents.toArray()).map((s) => s.slotId))
      const slot = (await db.slots.where('start').aboveOrEqual(from.toISOString()).sortBy('start')).find(
        (s) => !s.sport && s.location === template.location && s.maxMinutes >= minutes && !s.assignedTemplateId && !cancelled.has(s.id),
      )
      if (slot) {
        await db.slots.update(slot.id, { assignedTemplateId: template.id })
        target = '/woche'
      }
    }
  }
  await db.tips.update(tip.id, { status: 'accepted' })
  return target
}
