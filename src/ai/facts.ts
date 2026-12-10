import { sessionMinutes } from '../engine/sessionStats.ts'
import { dayKey, formatDayTime, windowStart } from '../engine/time.ts'
import { ampel, loggedVolume } from '../engine/volume.ts'
import type { WeekSlot } from '../features/week/useWeekPlan.ts'
import { MUSCLE_SHORT } from '../seed/exercises.ts'
import { MODULE_BY_ID } from '../sports/index.ts'
import type { Exercise, Session, SetLog, SkipEvent, Slot, VolumeTarget } from '../types.ts'
import { LOCATION_LABEL, SKIP_REASON_LABEL } from '../ui/labels.ts'

const round = (n: number) => Math.round(n * 10) / 10
const dayText = (iso: string) => new Date(iso).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' })

export interface ReviewInput {
  now: Date
  /** ohne die Sätze eines laufenden Trainings */
  logs: SetLog[]
  sessions: Session[]
  skips: SkipEvent[]
  slots: Slot[]
  exercises: Map<string, Exercise>
  targets: VolumeTarget[]
  templateName: (id: string) => string
  block: { blockNo: number; done: number; length: number }
  deload: boolean
}

/** Die Zahlen der letzten 7 Tage für den Wochenrückblick. Claude formuliert nur, gerechnet wird hier. */
export function reviewFacts(input: ReviewInput): Record<string, unknown> {
  const { now, exercises, targets } = input
  const from = windowStart(now)
  const a = from.toISOString()
  const b = now.toISOString()
  const inWindow = (iso: string) => iso >= a && iso <= b
  const volume = loggedVolume(input.logs, exercises, targets, from, now)
  const sessions = input.sessions.filter((s) => s.status !== 'running' && inWindow(s.startedAt)).sort((x, y) => (x.startedAt < y.startedAt ? -1 : 1))
  const strengthDays = new Set(sessions.filter((s) => !s.activity && !s.stretch).map((s) => dayKey(new Date(s.startedAt))))
  const planned = input.slots.filter((s) => !s.sport && inWindow(s.start))
  return {
    zeitraum: 'die letzten 7 Tage',
    deload: input.deload,
    volumen: targets.map((t) => {
      const sets = volume.groups[t.id] ?? 0
      return { gruppe: t.label, saetze: round(sets), ziel: t.targetMin, minimum: t.minimum, ampel: ampel(sets, t) }
    }),
    trainings: sessions.map((s) => ({
      tag: dayText(s.startedAt),
      name: s.templateName ?? 'Freies Workout',
      art: s.stretch ? 'Stretching' : s.activity ? 'Einheit' : 'Krafttraining',
      minuten: s.activity?.minutes ?? sessionMinutes(s),
      ...(s.status === 'aborted' ? { abgebrochen: true } : {}),
      ...(s.backfilled ? { nachgetragen: true } : {}),
    })),
    termine: { geplant: planned.length, mitTraining: planned.filter((s) => strengthDays.has(dayKey(new Date(s.start)))).length },
    ausgelassen: input.skips
      .filter((s) => inWindow(s.date))
      .map((s) => ({ tag: dayText(s.date), grund: SKIP_REASON_LABEL[s.reason], ...(s.plannedTemplateId ? { geplant: input.templateName(s.plannedTemplateId) } : {}) })),
    block: { nummer: input.block.blockNo, einheiten: input.block.done, von: input.block.length },
  }
}

const STATUS_TEXT = { open: 'offen', done: 'erledigt', skipped: 'abgesagt', missed: 'verpasst' } as const

/** Die Belegung einer Woche mit den Begründungen des Planers, für „Warum so geplant?". */
export function explainFacts(rows: WeekSlot[], warnings: string[], weekLabel: string): Record<string, unknown> {
  return {
    woche: weekLabel,
    termine: rows.map((r) => {
      const base = { termin: formatDayTime(r.start), status: STATUS_TEXT[r.status] }
      if (r.slot.sport) return { ...base, kurs: MODULE_BY_ID.get(r.slot.sport)?.name ?? r.slot.sport, minuten: r.slot.maxMinutes }
      const o = r.assignment?.option
      return {
        ...base,
        ort: LOCATION_LABEL[r.slot.location],
        zeitMinuten: r.slot.maxMinutes,
        ...(r.session ? { trainiert: r.session.templateName ?? 'Freies Workout' } : {}),
        ...(o
          ? {
              workout: o.template.name,
              dauerMinuten: o.minutes,
              selbstGewaehlt: r.assignment!.pinned,
              ...(o.trimmed.length ? { gekuerztUmUebungen: o.trimmed.length } : {}),
              begruendung: o.reason,
              bringt: o.gains.slice(0, 4).map((g) => ({ gruppe: g.target.label, saetze: round(o.added[g.target.id] ?? 0) })),
              ...(o.blocked.length ? { nichtErholt: [...new Set(o.blocked.map((x) => MUSCLE_SHORT[x.muscle]))] } : {}),
              alternativen: r.assignment!.alternatives.slice(0, 3).map((x) => x.template.name),
            }
          : {}),
        ...(r.assignment?.note ? { hinweis: r.assignment.note } : {}),
      }
    }),
    warnungen: warnings,
  }
}
