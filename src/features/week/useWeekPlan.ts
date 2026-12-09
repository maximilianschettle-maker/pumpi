import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo } from 'react'
import { useExerciseMap, useHistory, useSettings, useTargets, useTemplates } from '../../db/hooks.ts'
import { db } from '../../db/schema.ts'
import { ensureWeek } from '../../db/week.ts'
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
        return { slot, start, status: slotStatus({ id: slot.id, start }, sessions, history.skips, now) }
      })
      .sort((a, b) => a.start.getTime() - b.start.getTime())
    const plan = planSlots({
      now,
      slots: rows.map((r) => ({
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
      logs: history.logs,
      sessions,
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
          session: r.status === 'done' ? sessions.find((s) => dayKey(new Date(s.startedAt)) === day) : undefined,
          skip: r.status === 'skipped' ? history.skips.find((s) => s.slotId === r.slot.id || (!s.slotId && dayKey(new Date(s.date)) === day)) : undefined,
        }
      }),
    }
  }, [exercises, templates, targets, settings, history, slots, now, key, nextKey])
}
