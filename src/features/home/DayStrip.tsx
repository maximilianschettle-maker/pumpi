import { ChevronRight } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { sessionMinutes } from '../../engine/sessionStats.ts'
import { INTENSITY_LABEL, intensityOf, sportProfile } from '../../engine/sportLoad.ts'
import { heldSeconds, isFreePosition, minutesText } from '../../engine/stretch.ts'
import { addDays, dayKey, timeOf } from '../../engine/time.ts'
import { MODULE_BY_ID } from '../../sports/index.ts'
import type { Session, Settings } from '../../types.ts'
import { LOCATION_LABEL, SKIP_REASON_LABEL, setsLabel } from '../../ui/labels.ts'
import type { WeekSlot } from '../week/useWeekPlan.ts'

const DAY_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']
/** so viele Wochen zurück lässt sich wischen */
const WEEKS_BACK = 4

function sessionName(s: Session): string {
  return s.templateName ?? (s.sport ? MODULE_BY_ID.get(s.sport)?.name : undefined) ?? 'Freies Workout'
}

function sessionDetail(s: Session, settings: Settings, sets: number): string {
  if (s.stretch) return `${minutesText(heldSeconds(s.stretch))} Min. · ${s.stretch.every((h) => isFreePosition(h.positionId)) ? 'frei' : s.stretch.length === 1 ? '1 Position' : `${s.stretch.length} Positionen`}`
  if (s.activity) {
    const profile = sportProfile(s.sport, settings)
    return `${s.activity.minutes} Min. · ${profile ? `Intensität ${INTENSITY_LABEL[intensityOf(s.activity, profile)]}` : 'Einheit'}`
  }
  return `${sessionMinutes(s)} Min. · ${setsLabel(sets)}${s.status === 'aborted' ? ' · abgebrochen' : ''}`
}

/**
 * Die Tage zum Wischen: vier Wochen zurück bis Ende nächster Woche. Der Punkt zeigt, ob etwas gemacht,
 * geplant oder verpasst wurde; ein Tipp auf den Tag zeigt darunter, was an ihm los war oder ansteht.
 */
export default function DayStrip({
  monday,
  now,
  slots,
  sessions,
  setCounts,
  settings,
}: {
  monday: Date
  now: Date
  slots: WeekSlot[]
  sessions: Session[]
  setCounts: Map<string, number>
  settings: Settings
}) {
  const today = dayKey(now)
  const [selected, setSelected] = useState(today)
  const scroller = useRef<HTMLDivElement>(null)

  // beim Öffnen steht die laufende Woche im Bild
  useLayoutEffect(() => {
    const el = scroller.current
    if (el) el.scrollLeft = (el.scrollWidth / (WEEKS_BACK + 2)) * WEEKS_BACK
  }, [])

  const first = addDays(monday, -7 * WEEKS_BACK)
  const days = Array.from({ length: 7 * (WEEKS_BACK + 2) }, (_, i) => addDays(first, i))
  const sessionsByDay = new Map<string, Session[]>()
  for (const s of sessions) {
    const key = dayKey(new Date(s.startedAt))
    sessionsByDay.set(key, [...(sessionsByDay.get(key) ?? []), s])
  }
  const slotsByDay = new Map<string, WeekSlot[]>()
  for (const r of slots) {
    const key = dayKey(r.start)
    slotsByDay.set(key, [...(slotsByDay.get(key) ?? []), r])
  }

  const done = (sessionsByDay.get(selected) ?? []).sort((a, b) => (a.startedAt < b.startedAt ? -1 : 1))
  // erledigte Termine stehen schon als Training da
  const rest = (slotsByDay.get(selected) ?? []).filter((r) => r.status !== 'done')
  const selectedDate = new Date(`${selected}T12:00:00`)
  const title = selected === today ? 'Heute' : selectedDate.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <section className="space-y-2">
      <h2 className="ueberschrift">Deine Tage</h2>
      <div className="karte p-2">
        <div ref={scroller} className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="Tag wählen, zum Blättern wischen">
          {days.map((date, i) => {
            const key = dayKey(date)
            const had = (sessionsByDay.get(key) ?? []).some((s) => s.status !== 'aborted')
            const mine = slotsByDay.get(key) ?? []
            const dot = had ? 'bg-gruen' : mine.some((s) => s.status === 'open') ? 'bg-gedimmt' : mine.some((s) => s.status === 'missed') ? 'bg-rot' : 'bg-transparent'
            const on = key === selected
            return (
              <button
                key={key}
                type="button"
                aria-pressed={on}
                aria-label={date.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}
                onClick={() => setSelected(key)}
                className={`flex w-[14.2857%] shrink-0 flex-col items-center gap-1 rounded-2xl py-2 ${i % 7 === 0 ? 'snap-start' : ''} ${on ? 'rahmen' : 'border-2 border-transparent'}`}
              >
                <span className={`text-[11px] font-semibold ${key === today ? 'text-akzent' : 'text-gedimmt'}`}>{DAY_SHORT[i % 7]}</span>
                <span className={`text-base font-bold tabular-nums ${key > today ? 'text-gedimmt' : ''}`}>{date.getDate()}</span>
                <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
              </button>
            )
          })}
        </div>
      </div>

      <div className="karte divide-y divide-rand">
        <div className="px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-gedimmt">{title}</div>
        {done.map((s) => (
          <Link key={s.id} to={`/training/${s.id}`} className="flex min-h-14 items-center gap-3 px-4 py-3 active:opacity-70">
            <span className={`h-2 w-2 shrink-0 rounded-full ${s.status === 'aborted' ? 'bg-gedimmt' : 'bg-gruen'}`} />
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium">{sessionName(s)}</div>
              <div className="mt-0.5 text-xs text-gedimmt">
                {timeOf(new Date(s.startedAt))} · {sessionDetail(s, settings, setCounts.get(s.id) ?? 0)}
              </div>
            </div>
            <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
          </Link>
        ))}
        {rest.map((r) => {
          const module = r.slot.sport ? MODULE_BY_ID.get(r.slot.sport) : undefined
          const name = module?.name ?? r.slot.customName ?? r.assignment?.option?.template.name ?? 'Training'
          const state =
            r.status === 'open' ? 'geplant' : r.status === 'skipped' ? `abgesagt${r.skip ? ` (${SKIP_REASON_LABEL[r.skip.reason]})` : ''}` : module ? 'nicht eingetragen' : 'nicht trainiert'
          return (
            <Link key={r.slot.id} to="/woche" className="flex min-h-14 items-center gap-3 px-4 py-3 active:opacity-70">
              <span className={`h-2 w-2 shrink-0 rounded-full ${r.status === 'missed' ? 'bg-rot' : 'border border-gedimmt'}`} />
              <div className="min-w-0 flex-1">
                <div className={`truncate font-medium ${r.status === 'open' ? '' : 'text-gedimmt'}`}>{name}</div>
                <div className="mt-0.5 text-xs text-gedimmt">
                  {timeOf(r.start)} · {module ? '' : `${LOCATION_LABEL[r.slot.location]} · `}
                  {r.slot.maxMinutes} Min. · {state}
                </div>
              </div>
              <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
            </Link>
          )
        })}
        {done.length === 0 && rest.length === 0 && <p className="px-4 py-3 text-sm text-gedimmt">{selected > today ? 'Nichts geplant.' : selected === today ? 'Heute steht nichts an.' : 'Kein Eintrag.'}</p>}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Link to="/woche" className="taste text-gedimmt">
          Zur Woche
        </Link>
        <Link to="/kalender" className="taste text-gedimmt">
          Kalender
        </Link>
      </div>
    </section>
  )
}
