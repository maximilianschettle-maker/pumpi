import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useExerciseMap, useNow, useTargets } from '../../db/hooks.ts'
import { db } from '../../db/schema.ts'
import {
  addMonths,
  calendarEntries,
  isTraining,
  longestStreak,
  monthGrid,
  monthKey,
  monthSummary,
  parseMonth,
  sessionDigest,
  type CalendarEntry,
  type EntryKind,
} from '../../engine/calendar.ts'
import { dayKey, timeOf, weekStartOf } from '../../engine/time.ts'
import { MODULES } from '../../sports/index.ts'
import type { SetLog, SportId } from '../../types.ts'
import { SportStripe, sportColor, useSimple } from '../../ui/simple.tsx'
import { useWeekPlan } from '../week/useWeekPlan.ts'
import { LOCATION_LABEL, SKIP_REASON_LABEL, WEEKDAY_SHORT, formatSets, setsLabel } from '../../ui/labels.ts'

const SPORT_NAMES = new Map<string, string>(MODULES.map((m) => [m.id, m.name]))

/** Punkt im Raster und in der Legende je Art des Eintrags */
const DOT: Record<EntryKind, string> = {
  gym: 'bg-akzent',
  home: 'bg-gelb',
  activity: 'bg-[#A78BFA]',
  stretch: 'bg-gruen',
  planned: 'border border-gedimmt',
  missed: 'border border-rot',
  skipped: 'border border-rand',
}

const LEGEND: [EntryKind, string][] = [
  ['gym', 'Gym'],
  ['home', 'Home'],
  ['activity', 'Einheit'],
  ['stretch', 'Dehnen'],
  ['planned', 'Geplant'],
  ['missed', 'Verpasst'],
]

/** Sportart eines Eintrags für die Kennfarbe der einfachen Ansicht; ohne Angabe Krafttraining. */
function entrySport(e: CalendarEntry): SportId {
  return e.sport ?? e.session?.sport ?? e.slot?.sport ?? (e.slot?.kind === 'calisthenics' ? 'calisthenics' : 'kraft')
}

/** Punkt der einfachen Ansicht: gemacht = gefüllt in der Farbe der Sportart, geplant = Ring, verpasst = roter Ring, abgesagt = grauer Ring. */
function simpleDot(e: CalendarEntry): React.CSSProperties {
  if (e.session) return { backgroundColor: sportColor(entrySport(e)) }
  if (e.kind === 'missed') return { boxShadow: 'inset 0 0 0 1px #FF7B72' }
  if (e.kind === 'skipped') return { boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.3)' }
  return { boxShadow: `inset 0 0 0 1px ${sportColor(entrySport(e))}` }
}

function durationText(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return h === 0 ? `${m} Min.` : m === 0 ? `${h} Std.` : `${h} Std. ${m} Min.`
}

function Tile({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-xl bg-hoch px-2 py-2.5 text-center">
      <div className="text-lg font-bold">{value}</div>
      <div className="text-[11px] text-gedimmt">{label}</div>
    </div>
  )
}

function EntryCard({ entry, logs, back, currentWeek }: { entry: CalendarEntry; logs: SetLog[] | undefined; back: string; currentWeek: string }) {
  const exercises = useExerciseMap()
  const targets = useTargets()
  const time = timeOf(new Date(entry.at))
  const session = entry.session
  const simple = useSimple()

  if (!session) {
    const label = entry.kind === 'planned' ? 'Geplant' : entry.kind === 'missed' ? 'Nicht trainiert' : `Abgesagt${entry.reason ? ` (${SKIP_REASON_LABEL[entry.reason]})` : ''}`
    const body = (
      <>
        <div className={`text-xs ${entry.kind === 'missed' ? 'text-rot' : 'text-gedimmt'}`}>{label}</div>
        <div className="font-semibold">{entry.title}</div>
        <div className="text-xs text-gedimmt">
          {time}
          {entry.location ? ` · ${LOCATION_LABEL[entry.location]}` : ''}
          {entry.minutes ? ` · ${entry.minutes} Min.` : ''}
        </div>
      </>
    )
    // Termine dieser und der nächsten Woche lassen sich in der Wochenansicht bearbeiten
    const editable = !!entry.slot && entry.slot.weekStart >= currentWeek
    return editable ? (
      <Link to="/woche" className={`karte flex gap-3 px-4 py-3 active:opacity-70 ${simple ? 'items-stretch' : 'items-center'}`}>
        {simple && <SportStripe sport={entrySport(entry)} />}
        <div className="min-w-0 flex-1">{body}</div>
        <ChevronRight size={18} className="shrink-0 self-center text-gedimmt" aria-hidden />
      </Link>
    ) : (
      <div className="karte px-4 py-3 opacity-80">{body}</div>
    )
  }

  const strength = !session.activity && !session.stretch
  const digest = strength && logs && exercises && targets ? sessionDigest(logs, exercises, targets) : undefined
  return (
    <Link to={`/training/${session.id}`} state={{ back }} className="karte block px-4 py-3 active:opacity-70">
      <div className={`flex gap-3 ${simple ? 'items-stretch' : 'items-center'}`}>
        {simple ? <SportStripe sport={entrySport(entry)} /> : <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${DOT[entry.kind]}`} aria-hidden />}
        <div className="min-w-0 flex-1">
          <div className={simple ? 'break-words font-semibold' : 'font-semibold'}>{entry.title}</div>
          <div className="text-xs text-gedimmt">
            {time}
            {entry.location ? ` · ${LOCATION_LABEL[entry.location]}` : ''}
            {entry.minutes !== undefined ? ` · ${entry.minutes} Min.` : ''}
            {session.activity?.effort ? ` · Anstrengung ${session.activity.effort} von 5` : ''}
            {digest ? ` · ${setsLabel(digest.sets)}` : ''}
          </div>
        </div>
        <ChevronRight size={18} className="shrink-0 self-center text-gedimmt" aria-hidden />
      </div>
      {(session.status === 'aborted' || session.backfilled || session.isDeload) && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {session.status === 'aborted' && <span className="chip text-gelb">Abgebrochen</span>}
          {session.backfilled && <span className="chip">Nachgetragen</span>}
          {session.isDeload && <span className="chip">Deload</span>}
        </div>
      )}
      {digest && digest.groups.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {digest.groups.slice(0, 6).map((g) => (
            <span key={g.id} className="chip">
              {g.label} {formatSets(g.sets)}
            </span>
          ))}
        </div>
      )}
      {digest && digest.exercises.length > 0 && (
        <p className="mt-2 text-xs text-gedimmt">{digest.exercises.map((e) => `${e.name} ${e.sets}×`).join(' · ')}</p>
      )}
    </Link>
  )
}

export default function CalendarPage() {
  const now = useNow()
  const [params, setParams] = useSearchParams()
  const todayKey = dayKey(now)
  const selected = params.get('tag') ?? undefined
  const simple = useSimple()
  const month = parseMonth(params.get('monat')) ?? parseMonth(selected) ?? parseMonth(todayKey)!
  const isCurrentMonth = monthKey(month) === monthKey(now)
  // ohne Auswahl zeigt der laufende Monat den heutigen Tag
  const openDay = selected ?? (isCurrentMonth ? todayKey : undefined)

  const data = useLiveQuery(async () => {
    const [sessions, slots, skips, templates] = await Promise.all([db.sessions.toArray(), db.slots.toArray(), db.skipEvents.toArray(), db.templates.toArray()])
    return { sessions, slots, skips, templates }
  }, [])

  // was der Wochenplaner für die offenen Termine dieser und der nächsten Woche vorsieht
  const plan = useWeekPlan(now)
  const days = useMemo(() => {
    if (!data) return undefined
    const planned = new Map<string, string>()
    for (const r of plan?.slots ?? []) if (r.assignment?.option) planned.set(r.slot.id, r.assignment.option.template.name)
    return calendarEntries(data.sessions, data.slots, data.skips, { templates: new Map(data.templates.map((t) => [t.id, t.name])), sports: SPORT_NAMES, slots: planned }, now)
    // der Tageswechsel reicht: `now` tickt jede Minute
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, plan, todayKey])

  const entries = (openDay && days?.get(openDay)) || []
  const sessionIds = entries.filter(isTraining).map((e) => e.session!.id)
  const logs = useLiveQuery(() => (sessionIds.length > 0 ? db.setLogs.where('sessionId').anyOf(sessionIds).toArray() : Promise.resolve([] as SetLog[])), [sessionIds.join(',')])

  if (!days) return null

  const grid = monthGrid(month)
  const summary = monthSummary(days, month)
  const streak = longestStreak(days, month)
  const title = month.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })
  const goTo = (m: Date) => setParams({ monat: monthKey(m) }, { replace: true })
  const back = `/kalender?${new URLSearchParams(openDay ? { tag: openDay } : { monat: monthKey(month) }).toString()}`
  const openDate = openDay ? new Date(`${openDay}T12:00:00`) : undefined

  return (
    <div className="space-y-6">
      <div>
        <Link to="/woche" className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-gedimmt">
          <ArrowLeft size={18} aria-hidden /> Woche
        </Link>
        <h1 className="text-2xl font-bold">Kalender</h1>
      </div>

      <section className="karte p-3">
        <div className="flex items-center justify-between">
          <button type="button" aria-label="Monat zurück" className="flex h-11 w-11 items-center justify-center text-gedimmt active:opacity-70" onClick={() => goTo(addMonths(month, -1))}>
            <ChevronLeft size={22} aria-hidden />
          </button>
          <div className="text-center">
            <div className="font-semibold">{title}</div>
            {!isCurrentMonth && (
              <button type="button" className="text-xs text-akzent" onClick={() => setParams({}, { replace: true })}>
                Zu heute
              </button>
            )}
          </div>
          <button type="button" aria-label="Monat vor" className="flex h-11 w-11 items-center justify-center text-gedimmt active:opacity-70" onClick={() => goTo(addMonths(month, 1))}>
            <ChevronRight size={22} aria-hidden />
          </button>
        </div>

        <div className="mt-1 grid grid-cols-7 text-center text-[11px] text-gedimmt" aria-hidden>
          {WEEKDAY_SHORT.slice(1).map((d) => (
            <div key={d} className="py-1">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {grid.flat().map((cell) => {
            const list = days.get(cell.key) ?? []
            const trained = list.some(isTraining)
            const isOpen = cell.key === openDay
            if (simple) {
              // Einfache Ansicht: keine gefüllten Tage, heute warm, Sportarten als kleine Punkte
              const isToday = cell.key === todayKey
              return (
                <button
                  key={cell.key}
                  type="button"
                  aria-pressed={isOpen}
                  aria-label={`${cell.date.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}${list.length > 0 ? `: ${list.map((e) => e.title).join(', ')}` : ''}`}
                  onClick={() => setParams({ tag: cell.key }, { replace: true })}
                  className={`flex h-12 flex-col items-center justify-center gap-1 rounded-xl text-sm ${cell.inMonth ? '' : 'opacity-35'} ${isOpen ? 'bg-hoch' : ''}`}
                >
                  <span className={`flex h-6 w-6 items-center justify-center rounded-full tabular-nums ${isToday ? 'bg-akzent font-semibold text-grund' : trained ? 'font-semibold text-schrift' : 'text-gedimmt'}`}>{cell.date.getDate()}</span>
                  <span className="flex h-1.5 gap-0.5">
                    {list.slice(0, 4).map((e, i) => (
                      <span key={i} className="h-1.5 w-1.5 rounded-full" style={simpleDot(e)} />
                    ))}
                  </span>
                </button>
              )
            }
            return (
              <button
                key={cell.key}
                type="button"
                aria-pressed={isOpen}
                aria-label={`${cell.date.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}${list.length > 0 ? `: ${list.map((e) => e.title).join(', ')}` : ''}`}
                onClick={() => setParams({ tag: cell.key }, { replace: true })}
                className={`flex h-12 flex-col items-center justify-center gap-1 rounded-lg text-sm ${cell.inMonth ? '' : 'opacity-35'} ${
                  isOpen ? 'bg-akzent/25' : trained ? 'bg-hoch' : ''
                } ${cell.key === todayKey ? 'ring-1 ring-akzent' : ''} ${trained ? 'font-semibold text-schrift' : 'text-gedimmt'}`}
              >
                {cell.date.getDate()}
                <span className="flex h-1.5 gap-0.5">
                  {list.slice(0, 4).map((e, i) => (
                    <span key={i} className={`h-1.5 w-1.5 rounded-full ${DOT[e.kind]}`} />
                  ))}
                </span>
              </button>
            )
          })}
        </div>
        {simple && (
          <div className="mt-3 flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs text-gedimmt">
            {MODULES.filter((m) => grid.flat().some((cell) => (days.get(cell.key) ?? []).some((e) => entrySport(e) === m.id))).map((m) => (
              <span key={m.id} className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: sportColor(m.id) }} aria-hidden /> {m.name}
              </span>
            ))}
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full" style={{ boxShadow: 'inset 0 0 0 1px #B4B9C1' }} aria-hidden /> Geplant
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full" style={{ boxShadow: 'inset 0 0 0 1px #FF7B72' }} aria-hidden /> Verpasst
            </span>
          </div>
        )}
        <div className={simple ? 'hidden' : 'mt-3 flex flex-wrap justify-center gap-x-3 gap-y-1 text-[11px] text-gedimmt'}>
          {LEGEND.map(([kind, label]) => (
            <span key={kind} className="inline-flex items-center gap-1">
              <span className={`h-1.5 w-1.5 rounded-full ${DOT[kind]}`} aria-hidden /> {label}
            </span>
          ))}
        </div>
      </section>

      {openDate && (
        <section className="space-y-2">
          <h2 className="ueberschrift">{openDate.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
          {entries.length === 0 && <p className="karte p-4 text-sm text-gedimmt">{openDay! > todayKey ? 'Nichts geplant.' : 'Kein Training.'}</p>}
          {entries.map((e) => (
            <EntryCard
              key={e.session?.id ?? e.slot?.id ?? e.at}
              entry={e}
              logs={e.session ? logs?.filter((l) => l.sessionId === e.session!.id) : undefined}
              back={back}
              currentWeek={dayKey(weekStartOf(now))}
            />
          ))}
        </section>
      )}

      <section className="space-y-2">
        <h2 className="ueberschrift">{title} im Überblick</h2>
        <div className="karte space-y-3 p-4">
          <div className="grid grid-cols-4 gap-2">
            <Tile value={String(summary.count)} label={summary.count === 1 ? 'Einheit' : 'Einheiten'} />
            <Tile value={String(summary.days)} label={summary.days === 1 ? 'Tag' : 'Tage'} />
            <Tile value={summary.minutes >= 60 ? `${formatSets(summary.minutes / 60)} h` : `${summary.minutes}′`} label="Zeit" />
            <Tile value={String(streak)} label="am Stück" />
          </div>
          {summary.count === 0 ? (
            <p className="text-sm text-gedimmt">In diesem Monat ist kein Training eingetragen.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {summary.byTitle.map((t) => (
                <li key={t.title} className="flex justify-between gap-3">
                  <span className="min-w-0 truncate">{t.title}</span>
                  <span className="shrink-0 text-gedimmt">{t.count}×</span>
                </li>
              ))}
            </ul>
          )}
          {(summary.missed > 0 || summary.skipped > 0) && (
            <p className="text-xs text-gedimmt">
              {[summary.missed > 0 && `${summary.missed} ${summary.missed === 1 ? 'Termin' : 'Termine'} verpasst`, summary.skipped > 0 && `${summary.skipped} abgesagt`].filter(Boolean).join(' · ')}
            </p>
          )}
          {summary.minutes > 0 && (
            <p className="text-xs text-gedimmt">
              Zeit: {durationText(summary.minutes)}
              {summary.backfilled > 0 ? `, ohne ${summary.backfilled === 1 ? 'das nachgetragene Training' : `die ${summary.backfilled} nachgetragenen Trainings`}` : ''}
            </p>
          )}
        </div>
      </section>
    </div>
  )
}
