import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo } from 'react'
import { useExerciseMap, useHistory, useSettings, useTargets, useTemplates } from '../../db/hooks.ts'
import { db } from '../../db/schema.ts'
import { ensureWeek } from '../../db/week.ts'
import { activityLogs } from '../../engine/activity.ts'
import { MODULE_BY_ID } from '../../sports/index.ts'
import { planSlots, slotStatus, type Assignment, type Plan, type SlotStatus } from '../../engine/planner.ts'
import { addDays, dayKey, weekStartOf } from '../../engine/time.ts'
import type { Session, SkipEvent, Slot } from '../../types.ts'

export interface WeekSlot {
  slot: Slot
  start: Date
  status: SlotStatus
  assignment?: Assignment
  /** das Training dieses Tages, wenn erledigt */
  session?: Session
  skip?: SkipEvent
}

export interface WeekPlanData {
  plan: Plan
  /** diese und nächste Woche, nach Zeit sortiert */
  slots: WeekSlot[]
  thisWeek: Date
  nextWeek: Date
}

/** Termine dieser und der nächsten Woche samt Belegung. Rechnet bei jeder Änderung neu. */
export function useWeekPlan(now: Date): WeekPlanData | undefined {
  const exercises = useExerciseMap()
  const templates = useTemplates()
  const targets = useTargets()
  const settings = useSettings()
  const history = useHistory(now)
  const thisWeek = weekStartOf(now)
  const key = dayKey(thisWeek)
  const nextKey = dayKey(addDays(thisWeek, 7))

  useEffect(() => {
    const start = new Date(`${key}T00:00:00`)
    void ensureWeek(db, start).then(() => ensureWeek(db, addDays(start, 7)))
  }, [key])

  const slots = useLiveQuery(() => db.slots.where('weekStart').anyOf(key, nextKey).toArray(), [key, nextKey])

  return useMemo(() => {
    if (!exercises || !templates || !targets || !settings || !history || !slots) return undefined
    const sessions = history.running ? [...history.sessions, history.running] : history.sessions
    const rows = slots
      .map((slot) => {
        const start = new Date(slot.start)
        return { slot, start, status: slotStatus({ id: slot.id, start, sport: slot.sport }, sessions, history.skips, now) }
      })
      .sort((a, b) => a.start.getTime() - b.start.getTime())
    // Kommende Kurse (Pole, Tanzen) zählen schon mit, damit der Planer ihre Belastung berücksichtigt
    const upcoming = rows.flatMap((r) => {
      const activity = r.slot.sport && r.status === 'open' ? MODULE_BY_ID.get(r.slot.sport)?.activity : undefined
      return activity ? activityLogs(`geplant-${r.slot.id}`, activity.exerciseId, r.start, r.slot.maxMinutes, 3, activity.setsPerHour) : []
    })
    const courses = rows.flatMap((r) => {
      const module = r.slot.sport && r.status === 'open' ? MODULE_BY_ID.get(r.slot.sport) : undefined
      return module?.activity ? [{ start: r.start, name: module.name, exerciseId: module.activity.exerciseId }] : []
    })
    const strength = sessions.filter((s) => !s.activity)
    const plan = planSlots({
      now,
      courses,
      slots: rows.filter((r) => !r.slot.sport).map((r) => ({
        id: r.slot.id,
        start: r.start,
        location: r.slot.location,
        maxMinutes: r.slot.maxMinutes,
        pinnedTemplateId: r.slot.assignedTemplateId,
        open: r.status === 'open',
      })),
      exercises,
      templates,
      targets,
      settings,
      logs: upcoming.length ? history.logs.concat(upcoming) : history.logs,
      sessions: strength,
    })
    const byId = new Map(plan.assignments.map((a) => [a.slot.id, a]))
    return {
      plan,
      thisWeek: new Date(`${key}T00:00:00`),
      nextWeek: new Date(`${nextKey}T00:00:00`),
      slots: rows.map((r): WeekSlot => {
        const day = dayKey(r.start)
        return {
          ...r,
          assignment: byId.get(r.slot.id),
          session: r.status === 'done' ? sessions.find((s) => (r.slot.sport ? s.sport === r.slot.sport : !s.activity) && dayKey(new Date(s.startedAt)) === day) : undefined,
          skip: r.status === 'skipped' ? history.skips.find((s) => s.slotId === r.slot.id || (!s.slotId && dayKey(new Date(s.date)) === day)) : undefined,
        }
      }),
    }
  }, [exercises, templates, targets, settings, history, slots, now, key, nextKey])
}
