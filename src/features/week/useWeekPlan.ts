import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo } from 'react'
import { useExerciseMap, useHistory, useSettings, useTargets, useTemplates } from '../../db/hooks.ts'
import { db } from '../../db/schema.ts'
import { ensureWeek } from '../../db/week.ts'
import { activityBlocks, mainMuscles, sportBlocks, sportProfile } from '../../engine/sportLoad.ts'
import { MODULE_BY_ID } from '../../sports/index.ts'
import { dayRanks, planSlots, slotStatus, type Assignment, type Plan, type SlotStatus } from '../../engine/planner.ts'
import { addDays, dayKey, weekStartOf } from '../../engine/time.ts'
import type { Session, SkipEvent, Slot, WorkoutTemplate } from '../../types.ts'
import { EXPERIENCE_MAX_LEVEL } from '../../engine/flexGoals.ts'
import { flexCandidates, planFlexWeek, tiredMuscles } from '../../engine/flexPlan.ts'
import { MUSCLE_LABELS } from '../../seed/exercises.ts'
import { FLEX_GOAL_BY_ID } from '../../sports/goals.ts'
import { blockedAt } from '../stretch/useBlocked.ts'

export interface WeekSlot {
  slot: Slot
  start: Date
  status: SlotStatus
  assignment?: Assignment
  /** Flexibility-Termin: das Workout, das die App dafür vorschlägt */
  flex?: WorkoutTemplate
  /** heute ausgewichen, weil das Workout an der Reihe müde Muskeln fordert: fertiger Hinweis mit dem Grund */
  flexSwap?: string
  /** das Flexibility-Workout wurde für diesen Termin selbst gewählt */
  flexPinned?: boolean
  /** das Training dieses Tages, wenn erledigt */
  session?: Session
  skip?: SkipEvent
}

export interface WeekPlanData {
  plan: Plan
  /** diese und nächste Woche, nach Zeit sortiert */
  slots: WeekSlot[]
  /** beendete Trainings und Einheiten dieser Woche, die zu keinem Termin gehören: ein zweites oder drittes am Tag, oder eins ohne Termin */
  extras: Session[]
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
  // Flexibility-Workouts laufen nicht über den Kraft-Planer; ihre Termine belegt eine eigene, einfache Rechnung
  const flexTemplates = useLiveQuery(async () => (await db.templates.toArray()).filter((t) => t.sport === 'stretching'), [])

  return useMemo(() => {
    if (!exercises || !templates || !targets || !settings || !history || !slots || !flexTemplates) return undefined
    const sessions = history.running ? [...history.sessions, history.running] : history.sessions
    // zwei Termine derselben Art an einem Tag: das n-te Training des Tages gehört zum n-ten Termin
    const ranks = dayRanks(slots)
    const rows = slots
      .map((slot) => {
        const start = new Date(slot.start)
        return { slot, start, status: slotStatus({ id: slot.id, start, sport: slot.sport, rank: ranks.get(slot.id) }, sessions, history.skips, now) }
      })
      .sort((a, b) => a.start.getTime() - b.start.getTime())
    // Kommende Kurse (Pole, Tanzen) zählen schon mit, damit der Planer ihre Belastung berücksichtigt
    const open = rows.flatMap((r) => {
      const profile = r.slot.sport && r.status === 'open' ? sportProfile(r.slot.sport, settings) : undefined
      return profile ? [{ row: r, profile, name: MODULE_BY_ID.get(r.slot.sport!)!.name }] : []
    })
    const upcoming = open.flatMap(({ row, profile, name }) => activityBlocks(row.start, { minutes: row.slot.maxMinutes }, profile, name))
    const courses = open.map(({ row, profile, name }) => ({ start: row.start, name, muscles: mainMuscles(profile) }))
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
        custom: r.slot.custom?.template,
        open: r.status === 'open',
        kind: r.slot.kind,
      })),
      exercises,
      templates,
      targets,
      settings,
      logs: history.logs,
      blocks: sportBlocks(sessions, settings).concat(upcoming),
      sessions: strength,
    })
    const byId = new Map(plan.assignments.map((a) => [a.slot.id, a]))
    const experience = settings.flexLevel?.experience
    // selbst gewählte Workouts stehen fest; die App belegt nur die übrigen Termine
    const flexById = new Map(flexTemplates.map((t) => [t.id, t]))
    const pinnedFlex = (r: { slot: Slot }) => (r.slot.sport === 'stretching' && r.slot.assignedTemplateId ? flexById.get(r.slot.assignedTemplateId) : undefined)
    const flexSlots = rows.filter((r) => r.slot.sport === 'stretching' && r.status === 'open' && !pinnedFlex(r)).map((r) => ({ id: r.slot.id, start: r.start, maxMinutes: r.slot.maxMinutes }))
    const flexPool = flexCandidates(flexTemplates, (settings.flexGoals ?? []).flatMap((g) => FLEX_GOAL_BY_ID.get(g) ?? []), exercises, experience ? EXPERIENCE_MAX_LEVEL[experience] : undefined)
    // heute weicht der Plan müden Muskeln aus; mit den beendeten Trainings gerechnet, wie auf der Flexibility-Seite
    const blocked = blockedAt(history, exercises, settings, now)
    const flexPlan = planFlexWeek(flexSlots, flexPool, sessions, exercises, { now, blocked })
    // der Plan ohne Rücksicht auf müde Muskeln: wo er abweicht, wurde ausgewichen, und der Hinweis nennt den Grund
    const flexByTurn = planFlexWeek(flexSlots, flexPool, sessions, exercises)
    const flexSwap = (slotId: string, start: Date): string | undefined => {
      // nur heute: spätere Termine verschieben sich bloß in der Reihenfolge, dort wurde nicht ausgewichen
      if (dayKey(start) !== dayKey(now)) return undefined
      const turn = flexByTurn.get(slotId)
      if (!turn || turn.id === flexPlan.get(slotId)?.id) return undefined
      const muscles = tiredMuscles(turn.exercises, exercises, blocked).map((m) => MUSCLE_LABELS[m])
      if (muscles.length === 0) return undefined
      return `Ausgewichen: An der Reihe wäre „${turn.name}“. Noch nicht erholt: ${muscles.join(', ')}.`
    }
    const weekSlots = rows.map((r): WeekSlot => {
        const day = dayKey(r.start)
        return {
          ...r,
          assignment: byId.get(r.slot.id),
          flex: pinnedFlex(r) ?? flexPlan.get(r.slot.id),
          flexPinned: !!pinnedFlex(r),
          flexSwap: pinnedFlex(r) ? undefined : flexSwap(r.slot.id, r.start),
          session:
            r.status === 'done'
              ? sessions
                  .filter((s) => (r.slot.sport ? s.sport === r.slot.sport : !s.activity) && dayKey(new Date(s.startedAt)) === day)
                  .sort((a, b) => a.startedAt.localeCompare(b.startedAt))[ranks.get(r.slot.id) ?? 0]
              : undefined,
          skip: r.status === 'skipped' ? history.skips.find((s) => s.slotId === r.slot.id || (!s.slotId && dayKey(new Date(s.date)) === day)) : undefined,
        }
    })
    const atSlot = new Set(weekSlots.map((r) => r.session?.id))
    return {
      plan,
      thisWeek: new Date(`${key}T00:00:00`),
      nextWeek: new Date(`${nextKey}T00:00:00`),
      slots: weekSlots,
      extras: history.sessions.filter((s) => s.startedAt >= new Date(`${key}T00:00:00`).toISOString() && !atSlot.has(s.id)).sort((a, b) => a.startedAt.localeCompare(b.startedAt)),
    }
  }, [exercises, templates, targets, settings, history, slots, flexTemplates, now, key, nextKey])
}
