import { suggestFlexWorkout, tiredMuscles } from '../../engine/flexPlan.ts'
import { FLEX_GOAL_BY_ID } from '../../sports/goals.ts'
import { useBlockedMuscles } from '../stretch/useBlocked.ts'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronDown, ChevronRight, Lightbulb, Play, Plus } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { logActivity } from '../../db/activity.ts'
import { sportBlocks, sportTotals } from '../../engine/sportLoad.ts'
import ActivityForm from '../../ui/ActivityForm.tsx'
import { DEFAULT_SESSIONS_PER_WEEK, activityCount } from '../../engine/activity.ts'
import { useExerciseMap, useHistory, useNow, useProfile, useSettings, useTargets, useTemplates } from '../../db/hooks.ts'
import { MODULE_BY_ID, type SportModule } from '../../sports/index.ts'
import { stretchSummary } from '../../engine/stretch.ts'
import { DEFAULT_STRETCH_MINUTES, STRETCH_POSITION_BY_ID } from '../../sports/stretching.ts'
import { activeSkills, currentStage, mySkills, stageReady } from '../../sports/skills.ts'
import { db } from '../../db/schema.ts'
import { setDeload, skipToday, startFreeSession, startSession, unskipToday } from '../../db/sessions.ts'
import { acceptTip, dismissTip, ensureTip } from '../../db/tips.ts'
import { countsForBlock, deloadActive } from '../../engine/block.ts'
import { backupDue, sessionMinutes } from '../../engine/sessionStats.ts'
import { blockProgress, suggest, type Option } from '../../engine/suggest.ts'
import { addDays, dayKey, timeOf } from '../../engine/time.ts'
import type { Location } from '../../types.ts'
import { LOCATION_LABEL, SKIP_REASONS, SKIP_REASON_LABEL as REASON_LABEL, formatSets, setsLabel } from '../../ui/labels.ts'
import DayStrip from './DayStrip.tsx'
import MuscleMap from '../../ui/MuscleMap.tsx'
import VolumeBars from '../../ui/VolumeBars.tsx'
import TermInfo from '../../ui/Term.tsx'
import { FocusCard, SportStripe } from '../../ui/simple.tsx'
import type { ReactNode } from 'react'
import type { SportId } from '../../types.ts'
import type { PreviewState } from '../session/PreviewPage.tsx'
import { useWeekPlan, type WeekSlot } from '../week/useWeekPlan.ts'

// bis 45 Minuten in 5er-Schritten (dort macht jeder Schritt eine Übung aus), darüber in 10er-Schritten bis 90
const MINUTE_CHOICES = [15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 90]

const CHOICE_KEY = 'pumpi.start'

interface Choice {
  location: Location
  minutes: number
}

/** Eine heute getroffene Wahl von Ort und Zeit gilt für den Rest des Tages. */
function storedChoice(today: string): Choice | undefined {
  try {
    const raw = JSON.parse(localStorage.getItem(CHOICE_KEY) ?? 'null')
    if (raw?.day === today && (raw.location === 'gym' || raw.location === 'home') && typeof raw.minutes === 'number') return raw
  } catch {
    // unlesbar: ignorieren
  }
  return undefined
}

/** Die Empfehlung: groß, mit der einen wichtigsten Taste. „Starten" beginnt sofort, „ansehen" öffnet die Vorschau. */
function HeroCard({ option, name, adjusted, simple, calm, onStart, onOpen }: { option: Option; name?: string; adjusted?: boolean; simple?: boolean; calm?: boolean; onStart: () => void; onOpen: () => void }) {
  const { template } = option
  if (simple) {
    // Einfache Ansicht: das Workout als warme Fokuskarte; steht heute etwas anderes vorn, als ruhige Karte.
    const meta = `${LOCATION_LABEL[template.location]} · ca. ${option.minutes} Min. · ${template.exercises.length} Übungen`
    const muscles = option.gains.slice(0, 4).map((g) => g.target.label).join(', ')
    const title = (
      <>
        <span className="break-words">{name ?? template.name}</span>
        {option.trimmed.length > 0 && <span className="text-base font-normal opacity-80"> (gekürzt)</span>}
        {adjusted && <span className="text-base font-normal opacity-80"> (angepasst)</span>}
      </>
    )
    const sub = (
      <>
        <p className="mt-1 text-sm">{name && name !== template.name ? `${template.name} · ` : ''}{meta}</p>
        {muscles && <p className="mt-0.5 text-sm opacity-80">{muscles}</p>}
      </>
    )
    const why = (
      <details className="karte px-4">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
          Warum dieses Workout?
          <ChevronDown size={16} className="shrink-0 text-gedimmt" aria-hidden />
        </summary>
        <div className="space-y-2 pb-4">
          <p className="text-sm">{option.reason}</p>
          {template.tuned && template.tuned.length > 0 && <p className="text-xs text-gedimmt">Für deine Wochenziele ergänzt: {template.tuned.join(', ')}.</p>}
          {option.trimmed.length > 0 && <p className="text-xs text-gedimmt">Für die Zeit gekürzt, es entfällt: {option.trimmed.join(', ')}.</p>}
          {option.gains.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {option.gains.slice(0, 4).map((g) => (
                <span key={g.target.id} className="chip">
                  {g.target.label} +{formatSets(option.added[g.target.id])}
                </span>
              ))}
            </div>
          )}
        </div>
      </details>
    )
    if (calm) {
      return (
        <>
          <div className="karte p-4">
            <h3 className="text-lg font-semibold leading-snug">{title}</h3>
            <div className="text-gedimmt">{sub}</div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={onStart} className="taste-akzent flex-1">
                <Play size={18} className="fill-grund" aria-hidden /> Workout starten
              </button>
              <button type="button" onClick={onOpen} aria-label={`${name ?? template.name} ansehen`} className="taste flex-1">
                Ansehen &amp; anpassen
              </button>
            </div>
          </div>
          {why}
        </>
      )
    }
    return (
      <>
        <FocusCard label="Heute" title={title}>
          {sub}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={onStart} className="taste-dunkel min-h-14 flex-1 text-base">
              <Play size={18} className="fill-white" aria-hidden /> Workout starten
            </button>
            <button type="button" onClick={onOpen} aria-label={`${name ?? template.name} ansehen`} className="taste-fokus-neben min-h-14 flex-1">
              Ansehen &amp; anpassen
            </button>
          </div>
        </FocusCard>
        {why}
      </>
    )
  }
  return (
    <div className="karte space-y-2.5 p-5">
      <div className="text-xs font-bold uppercase tracking-wider text-akzent">
        Heute · {LOCATION_LABEL[template.location]} · ca. {option.minutes} Min.
      </div>
      <div className="font-display text-3xl font-bold leading-none">
        {name ?? template.name}
        {option.trimmed.length > 0 && <span className="font-sans text-base font-normal text-gedimmt"> (gekürzt)</span>}
        {adjusted && <span className="font-sans text-base font-normal text-akzent"> (angepasst)</span>}
      </div>
      <p className="text-sm text-schrift/90">
        {name && name !== template.name ? `${template.name} · ` : ''}
        {template.exercises.length} Übungen{simple ? '' : `. ${option.reason}`}
      </p>
      {!simple && template.tuned && template.tuned.length > 0 && <p className="text-xs text-gedimmt">Für deine Wochenziele ergänzt: {template.tuned.join(', ')}.</p>}
      {!simple && option.gains.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {option.gains.slice(0, 4).map((g) => (
            <span key={g.target.id} className="chip">
              {g.target.label} +{formatSets(option.added[g.target.id])}
            </span>
          ))}
        </div>
      )}
      <button type="button" onClick={onStart} className="taste-akzent !mt-4 min-h-[4.5rem] w-full font-display text-xl font-bold">
        <Play size={22} className="fill-grund" aria-hidden /> Starten
      </button>
      <button type="button" onClick={onOpen} aria-label={`${name ?? template.name} ansehen`} className="taste-rahmen w-full">
        Workout ansehen und anpassen
      </button>
      {simple && (
        <details>
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm text-gedimmt [&::-webkit-details-marker]:hidden">
            Warum dieses Workout?
            <ChevronDown size={16} className="shrink-0" aria-hidden />
          </summary>
          <div className="space-y-2 pb-1">
            <p className="text-sm">{option.reason}</p>
            {template.tuned && template.tuned.length > 0 && <p className="text-xs text-gedimmt">Für deine Wochenziele ergänzt: {template.tuned.join(', ')}.</p>}
            {option.trimmed.length > 0 && <p className="text-xs text-gedimmt">Für die Zeit gekürzt, es entfällt: {option.trimmed.join(', ')}.</p>}
            {option.gains.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {option.gains.slice(0, 4).map((g) => (
                  <span key={g.target.id} className="chip">
                    {g.target.label} +{formatSets(option.added[g.target.id])}
                  </span>
                ))}
              </div>
            )}
          </div>
        </details>
      )}
    </div>
  )
}

/** Ein weiterer Vorschlag. Antippen öffnet die Vorschau, gestartet wird erst dort. */
function OptionCard({ option, name, onOpen }: { option: Option; name?: string; onOpen: () => void }) {
  const { template } = option
  return (
    <button type="button" onClick={onOpen} aria-label={`${name ?? template.name} ansehen`} className="karte flex w-full items-center gap-3 p-4 text-left active:opacity-70">
      <div className="min-w-0 flex-1">
        <div className="font-semibold">
          {name ?? template.name}
          {option.trimmed.length > 0 && <span className="font-normal text-gedimmt"> (gekürzt)</span>}
        </div>
        <div className="mt-0.5 text-xs text-gedimmt">
          {LOCATION_LABEL[template.location]} · ca. {option.minutes} Min. · {template.exercises.length} Übungen
        </div>
        <p className="mt-2 text-sm">{option.reason}</p>
      </div>
      <ChevronRight size={20} className="shrink-0 text-gedimmt" aria-hidden />
    </button>
  )
}

const LIVE_KEY = 'pumpi.einheit'

/** Eine gestartete Einheit (Tanzen, Pole Dance …): nur die Startzeit, damit „Beenden" die Dauer kennt. */
interface LiveUnit {
  slotId: string
  startedAt: string
}

function storedLive(today: string): LiveUnit | undefined {
  try {
    const raw = JSON.parse(localStorage.getItem(LIVE_KEY) ?? 'null') as (LiveUnit & { day: string }) | null
    return raw && raw.day === today ? { slotId: raw.slotId, startedAt: raw.startedAt } : undefined
  } catch {
    return undefined
  }
}

/**
 * Was heute laut Plan außer Krafttraining ansteht: eine Einheit wie Tanzen oder Pole Dance, oder Stretching.
 * „Starten" lässt die Zeit mitlaufen, „Beenden" trägt die Einheit mit der gemessenen Dauer ein.
 */
function SportToday({ row, module, suggest, live, now, simple, focus, onStart, onStop }: { row: WeekSlot; module: SportModule; suggest?: { id: string; name: string }; live?: LiveUnit; now: Date; simple?: boolean; focus?: boolean; onStart: () => void; onStop: () => void }) {
  // 'stop' = nach dem Beenden, 'late' = ohne Timer nachtragen
  const [form, setForm] = useState<'stop' | 'late' | null>(null)
  const elapsed = live ? Math.max(1, Math.round((now.getTime() - new Date(live.startedAt).getTime()) / 60_000)) : 0
  // Einfache Ansicht: als Fokus des Tages warm, sonst ruhig und kleiner. Die ausführliche Ansicht nutzt die bisherigen Klassen.
  const warm = simple && focus
  const card = warm ? 'fokus space-y-2.5' : simple ? 'karte space-y-2.5 p-4' : 'karte space-y-2.5 p-5'
  const main = warm ? 'taste-dunkel !mt-4 min-h-14 w-full text-base' : simple ? 'taste-akzent !mt-3 w-full' : 'taste-akzent !mt-4 min-h-[4.5rem] w-full font-display text-xl font-bold'
  const side = warm ? 'taste-fokus-neben w-full' : 'taste w-full'
  const text = warm ? 'text-sm' : 'text-sm text-schrift/90'
  const playFill = warm ? 'fill-white' : 'fill-grund'
  const head = simple ? (
    <>
      <div className={`text-sm font-semibold ${warm ? 'opacity-80' : 'text-gedimmt'}`}>
        {live ? 'Läuft' : focus ? 'Heute' : 'Später'} · {timeOf(row.start)} · {row.slot.maxMinutes} Min.
      </div>
      <div className={`break-words font-semibold leading-tight ${warm ? 'text-2xl' : 'text-lg'}`}>{module.name}</div>
    </>
  ) : (
    <>
      <div className="text-xs font-bold uppercase tracking-wider text-akzent">
        {live ? 'Läuft' : 'Heute'} · {timeOf(row.start)} · {row.slot.maxMinutes} Min.
      </div>
      <div className="font-display text-3xl font-bold leading-none">{module.name}</div>
    </>
  )
  if (!module.activity) {
    return (
      <div className={card}>
        {head}
        {suggest ? (
          <>
            <p className={text}>
              Heute im Plan: <span className="font-semibold">{suggest.name}</span>. Die aktiv arbeitenden Muskeln zählen in dein Wochenvolumen. Ein anderes Workout wählst du unter Woche am Termin.
            </p>
            <Link to={`/dehnen/workout/${suggest.id}`} className={main}>
              <Play size={22} className={playFill} aria-hidden /> Ansehen
            </Link>
            <Link to={`/dehnen/generator`} className={side}>
              Für {row.slot.maxMinutes} Min. selbst zusammenstellen
            </Link>
          </>
        ) : (
          <>
            <p className={text}>Steht heute in deinem Plan. Wähle eine Routine oder ein Workout, oder stell dir eines für deine Zeit zusammen.</p>
            <Link to="/dehnen" className={main}>
              <Play size={22} className={playFill} aria-hidden /> Starten
            </Link>
          </>
        )}
      </div>
    )
  }
  if (form) {
    return (
      <div className="karte space-y-3 border-akzent p-5">
        {head}
        <ActivityForm
          module={module}
          minutes={form === 'stop' ? elapsed : row.slot.maxMinutes}
          day={dayKey(row.start)}
          submitLabel="Eintragen"
          onCancel={() => setForm(null)}
          onSubmit={async (v) => {
            const start = form === 'stop' && live ? new Date(live.startedAt) : row.start
            await logActivity(db, module.id, { start, minutes: v.minutes, intensity: v.intensity, effort: v.effort, strained: v.strained, slotId: row.slot.id })
            onStop()
          }}
        />
      </div>
    )
  }
  return (
    <div className={`${card} ${live && !warm ? 'border-akzent' : ''}`}>
      {head}
      <p className={text}>{live ? `Seit ${elapsed} Min. Wenn du fertig bist, trägst du nur noch die Intensität ein.` : 'Steht heute in deinem Plan.'}</p>
      {live ? (
        <button type="button" onClick={() => setForm('stop')} className={main}>
          Beenden und eintragen
        </button>
      ) : (
        <button type="button" onClick={onStart} className={main}>
          <Play size={22} className={playFill} aria-hidden /> Starten
        </button>
      )}
      <button type="button" onClick={live ? onStop : () => setForm('late')} className={side}>
        {live ? 'Abbrechen' : 'Schon gemacht? Ohne Timer eintragen'}
      </button>
    </div>
  )
}

/** Kachel einer Sportart im zweispaltigen Raster der einfachen Ansicht: Farbstreifen, Name, Stand; optional eine Taste (Plus). */
function SportTile({ sport, name, to, action, highlight, children }: { sport: SportId; name: string; to?: string; action?: ReactNode; highlight?: boolean; children: ReactNode }) {
  const body = (
    <>
      <SportStripe sport={sport} />
      <div className="min-w-0 flex-1">
        <div className="break-words text-base font-semibold leading-snug">{name}</div>
        <div className="mt-1">{children}</div>
        {action && <div className="mt-2">{action}</div>}
      </div>
    </>
  )
  const frame = `karte flex min-h-24 gap-3 p-3 ${highlight ? '!border-gruen' : ''}`
  if (to && !action) {
    return (
      <Link to={to} className={`${frame} active:opacity-70`}>
        {body}
      </Link>
    )
  }
  return (
    <div className={frame}>{body}</div>
  )
}

export default function StartPage() {
  const navigate = useNavigate()
  const now = useNow()
  const exercises = useExerciseMap()
  const templates = useTemplates()
  // Workouts aus Flexibility & Mobility, die auch unter einer anderen Sportart stehen (z. B. Ballet Conditioning unter Tanzen)
  // alle Flexibility-Workouts: für den Vorschlag an einem Flexibility-Tag
  const flexWorkouts = useLiveQuery(async () => (await db.templates.toArray()).filter((t) => t.sport === 'stretching'), [])
  const blockedNow = useBlockedMuscles()
  const sharedWorkouts = useLiveQuery(async () => (await db.templates.toArray()).filter((t) => t.sport === 'stretching' && (t.sports?.length ?? 0) > 0), [])
  const targets = useTargets()
  const settings = useSettings()
  const history = useHistory(now)
  const week = useWeekPlan(now)
  const setCounts = useLiveQuery(async () => {
    const counts = new Map<string, number>()
    await db.setLogs.each((l) => counts.set(l.sessionId, (counts.get(l.sessionId) ?? 0) + 1))
    return counts
  }, [])

  const tip = useLiveQuery(() => db.tips.filter((t) => t.status === 'open').first(), [])
  const sessionCount = history?.sessions.length

  const today = dayKey(now)
  // höchstens ein neuer Tipp pro Woche; geprüft beim Öffnen und nach jedem Training
  useEffect(() => {
    if (sessionCount !== undefined) void ensureTip(db)
  }, [today, sessionCount])
  const [override, setOverride] = useState<Choice | undefined>(() => storedChoice(today))
  const [skipOpen, setSkipOpen] = useState(false)
  // weitere Vorschläge, Auslassen, andere Vorlage, freies Workout: erst auf Wunsch
  const [moreOpen, setMoreOpen] = useState(false)
  const profile = useProfile()
  // Flexibility-Tag: aus den Workouts der eigenen Ziele das, was am längsten nicht dran war und keine müden Muskeln fordert
  const focusIds = new Set((settings?.flexGoals ?? []).flatMap((g) => FLEX_GOAL_BY_ID.get(g)?.workouts ?? []))
  const flexToday = exercises && blockedNow && history && flexWorkouts ? suggestFlexWorkout(flexWorkouts.filter((t) => focusIds.has(t.id)), history.sessions, exercises, blockedNow) : undefined
  const activities = (profile ?? []).map((p) => MODULE_BY_ID.get(p.sport)).filter((m): m is SportModule => !!m?.activity)
  // Einheit, die gerade eingetragen wird
  const [unit, setUnit] = useState<SportModule | null>(null)
  const bodyWeight = useLiveQuery(async () => (await db.bodyWeights.orderBy('date').last()) ?? null, [])
  const [volumeView, setVolumeView] = useState<'body' | 'bars'>(() => (localStorage.getItem('pumpi.volumen') === 'bars' ? 'bars' : 'body'))
  const [forceTrain, setForceTrain] = useState(false)
  const [live, setLive] = useState<LiveUnit | undefined>(() => storedLive(today))

  // Der heutige Trainingstermin aus dem Wochenplan gibt Ort und Zeit vor, sonst Gym mit 40 Minuten
  // Bei zwei Terminen am Tag gilt der nächste offene: nach dem ersten Training führt die Startseite zum zweiten.
  const todaysSlot = useMemo(() => {
    const mine = (week?.slots ?? []).filter((s) => dayKey(s.start) === today && !s.slot.sport && s.status !== 'missed')
    return mine.find((s) => s.status === 'open') ?? mine[0]
  }, [week, today])
  const choice: Choice = useMemo(() => {
    if (override) return override
    return todaysSlot ? { location: todaysSlot.slot.location, minutes: todaysSlot.slot.maxMinutes } : { location: 'gym', minutes: 40 }
  }, [override, todaysSlot])

  const suggestion = useMemo(() => {
    if (!exercises || !templates || !targets || !settings || !history) return undefined
    return suggest({
      now,
      location: choice.location,
      maxMinutes: choice.minutes,
      exercises,
      templates,
      targets,
      settings,
      logs: history.logs,
      // Einheiten wie Pole oder Tanzen sind kein Workout: sie sperren den Tag nicht
      sessions: history.sessions.filter((s) => !s.activity),
      skips: history.skips,
      blocks: sportBlocks(history.sessions, settings),
    })
  }, [now, choice, exercises, templates, targets, settings, history])

  if (!exercises || !templates || !targets || !settings || !history || !suggestion || !setCounts || !week || bodyWeight === undefined) return null

  // erster Start: erst die Einrichtung
  if (!settings.setupDone && !settings.goalsReviewed) return <Navigate to="/einrichtung" replace />

  // Sport-Einheiten der letzten 7 Tage: getrennt von den Kraft-Sätzen
  const sport = sportTotals(history.sessions, settings, addDays(now, -7), now, bodyWeight?.kg)

  // Das Workout des heutigen Termins steht immer vorn: Start und Woche sagen dasselbe.
  // Ort und Zeit, die man hier wählt, gelten nur für die anderen Vorschläge darunter.
  const planned = todaysSlot?.status === 'open' ? todaysSlot.assignment?.option : undefined
  const options = planned ? [planned, ...suggestion.options.filter((o) => o.template.id !== planned.template.id)].slice(0, 3) : suggestion.options

  const running = history.running
  const hasSkills = activeSkills(profile ?? []).length > 0
  const skills = mySkills(profile ?? [], settings.mySkills)
  // zu welcher Sportart die Skills gehören (bisher nur Calisthenics): steht als Zeile über der Karte
  const skillSports = [...new Set(activeSkills(profile ?? []).map((k) => MODULE_BY_ID.get(k.sport)?.name ?? k.sport))].join(' · ')
  const skillReady = skills.find((s) => stageReady(s, currentStage(s, settings.skillStages, templates), history.logs))
  const stretchEntry = profile?.find((p) => p.sport === 'stretching')
  const stretchGoal = stretchEntry ? (stretchEntry.minutesPerWeek ?? DEFAULT_STRETCH_MINUTES) : undefined
  const stretchMinutes = Math.round(stretchSummary(history.sessions, STRETCH_POSITION_BY_ID, addDays(now, -7), now).seconds / 60)
  const block = blockProgress(history.sessions.filter(countsForBlock).length, settings.blockLengthSessions)
  const deload = deloadActive(settings, now)
  const todaysSkip = history.skips.find((s) => dayKey(new Date(s.date)) === today)
  // Einheiten anderer Sportarten, die heute im Plan stehen und noch offen sind
  const sportToday = week.slots.flatMap((row) => {
    const module = row.slot.sport && dayKey(row.start) === today && row.status === 'open' ? MODULE_BY_ID.get(row.slot.sport) : undefined
    return module ? [{ row, module }] : []
  })
  const sportDone = week.slots.flatMap((row) => {
    const module = row.slot.sport && dayKey(row.start) === today && row.status === 'done' ? MODULE_BY_ID.get(row.slot.sport) : undefined
    return module ? [module.name] : []
  })
  // Am Tag mit Training und Sport steht oben, was laut Plan zuerst dran ist.
  const trainFirst = !!todaysSlot && sportToday.length > 0 && todaysSlot.start < sportToday[0].row.start
  // Steht heute kein Training im Plan (nur eine andere Sportart oder gar nichts), drängt sich kein Workout vor.
  // Ohne eigenen Plan bleibt es beim Vorschlag, sonst stünde die Startseite an freien Tagen leer da.
  const sportOnly = !todaysSlot && (sportToday.length > 0 || sportDone.length > 0 || !!settings.standardCustom)
  // heute schon trainiert, aber im Plan steht noch ein offener Termin: dessen Workout kommt ohne Umweg
  const secondPlanned = suggestion.status === 'doneToday' && todaysSlot?.status === 'open'
  const showOptions = !running && (suggestion.status === 'train' || forceTrain || secondPlanned) && (!sportOnly || forceTrain)

  function startUnit(slotId: string) {
    const next = { slotId, startedAt: new Date().toISOString() }
    localStorage.setItem(LIVE_KEY, JSON.stringify({ day: today, ...next }))
    setLive(next)
  }

  function stopUnit() {
    localStorage.removeItem(LIVE_KEY)
    setLive(undefined)
  }

  function choose(patch: Partial<Choice>) {
    const next = { ...choice, ...patch }
    setOverride(next)
    localStorage.setItem(CHOICE_KEY, JSON.stringify({ day: today, ...next }))
  }

  // Der eigene Name aus dem Wochenplan gehört zum heutigen Termin und seinem Workout
  const plannedName = planned ? todaysSlot?.slot.customName : undefined

  function open(option: Option) {
    const mine = option === planned
    const state: PreviewState = {
      template: option.template,
      reason: option.reason,
      trimmed: option.trimmed,
      name: mine ? plannedName : undefined,
      slotId: mine ? todaysSlot?.slot.id : undefined,
      original: mine ? todaysSlot?.slot.custom?.original : undefined,
    }
    navigate('/start', { state })
  }

  /** Startet die Empfehlung sofort, so wie sie dasteht (gekürzt, mit dem Namen aus dem Wochenplan). */
  async function startNow(option: Option) {
    const name = option === planned ? plannedName : undefined
    const session = await startSession(db, name ? { ...option.template, name } : option.template, exercises!)
    navigate(`/training/${session.id}`)
  }

  async function startFree() {
    const session = await startFreeSession(db, choice.location)
    navigate(`/training/${session.id}`)
  }

  const simple = settings.simpleView === true
  // ohne Empfehlung stehen die Auswege gleich offen
  const more = moreOpen || !showOptions || options.length === 0

  // Ort und Zeit für die Vorschläge der App
  const placeTime = (
      <div className="flex gap-2">
        <div className="flex flex-1 rounded-xl bg-hoch p-1" role="group" aria-label="Ort">
          {(['gym', 'home'] as const).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => choose({ location: l })}
              aria-pressed={choice.location === l}
              className={`min-h-10 flex-1 rounded-lg text-sm font-semibold ${choice.location === l ? 'bg-akzent text-grund' : 'text-gedimmt'}`}
            >
              {LOCATION_LABEL[l]}
            </button>
          ))}
        </div>
        <label className="flex-1">
          <span className="sr-only">Zeit</span>
          <select value={choice.minutes} onChange={(e) => choose({ minutes: Number(e.target.value) })} className="feld">
            {[...new Set([...MINUTE_CHOICES, choice.minutes])]
              .sort((a, b) => a - b)
              .map((m) => (
                <option key={m} value={m}>
                  {m} Min. Zeit
                </option>
              ))}
          </select>
        </label>
      </div>
  )

  const sportSection = sportToday.length > 0 && (
      <section className="space-y-3">
        <h2 className="ueberschrift">{trainFirst ? 'Später heute' : 'Heute im Plan'}</h2>
        {sportToday.map(({ row, module }, index) => (
          <SportToday
            key={row.slot.id}
            simple={simple}
            focus={!trainFirst && !running && (index === 0 || live?.slotId === row.slot.id)}
            row={row}
            module={module}
            suggest={module.id === 'stretching' ? (row.flex && (row.flexPinned || (exercises && blockedNow && tiredMuscles(row.flex.exercises, exercises, blockedNow).length === 0)) ? row.flex : (flexToday ?? row.flex)) : undefined}
            now={now}
            live={live?.slotId === row.slot.id ? live : undefined}
            onStart={() => startUnit(row.slot.id)}
            onStop={stopUnit}
          />
        ))}
      </section>
  )

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <div className={simple ? 'text-sm text-gedimmt' : 'text-xs font-semibold uppercase tracking-wider text-gedimmt'}>{now.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
          <h1 className={simple ? 'mt-1 break-words' : 'mt-1 truncate text-4xl font-bold leading-none'}>{settings.name ? `Hallo ${settings.name}` : 'Pumpi'}</h1>
        </div>
        {!simple && (
          <span className="chip shrink-0">
            Block {block.blockNo} · {block.done}/{block.length}
          </span>
        )}
      </div>

      {backupDue(history.sessions, settings.lastBackupAt) && (
        <Link to="/daten" className="karte flex items-center gap-3 border-gelb/40 bg-gelb/10 p-4 text-sm">
          <span className="flex-1">Seit dem letzten Backup sind 10 Trainings dazugekommen. Jetzt sichern.</span>
          <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
        </Link>
      )}

      {deload && (
        <div className="karte space-y-3 border-akzent p-4">
          <div>
            <div className="font-semibold">Deload-Woche{simple && <TermInfo term="deload" className="-my-2" />}</div>
            <p className="mt-1 text-sm text-gedimmt">
              {block.done === 0 && block.blockNo > 1 ? `Block ${block.blockNo - 1} ist geschafft. ` : ''}Bis{' '}
              {new Date(settings.deloadUntil!).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}{' '}
              {settings.deloadMode === 'halfWeight' ? 'trainierst du mit halbem Gewicht' : 'machst du jede Übung nur einen Satz, das Gewicht bleibt'}.
              Ampel und Tipps pausieren so lange.
            </p>
          </div>
          <button type="button" className="taste w-full text-gedimmt" onClick={() => void setDeload(db, false)}>
            Deload beenden
          </button>
        </div>
      )}

      {tip && !deload && (
        <div className="karte space-y-3 p-4">
          <div className="flex gap-3">
            <Lightbulb size={20} className="mt-0.5 shrink-0 text-gelb" aria-hidden />
            <div>
              <div className={simple ? 'text-sm font-semibold' : 'text-xs font-semibold uppercase tracking-wider text-gedimmt'}>Tipp der Woche</div>
              <p className="mt-1 text-sm">{tip.text}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              className="taste-akzent"
              onClick={async () => {
                const target = await acceptTip(db, tip)
                if (target) navigate(target)
              }}
            >
              {tip.type === 'swap' ? 'Tauschen' : tip.type === 'skip' ? 'Kürzen' : tip.type === 'direct' ? 'Aufnehmen' : 'Einplanen'}
            </button>
            <button type="button" className="taste" onClick={() => void dismissTip(db, tip.id)}>
              Nein danke
            </button>
          </div>
        </div>
      )}

      {settings.goalsReviewed && !settings.homeGear && (
        <div className="karte space-y-3 border-akzent p-4">
          <div>
            <div className="font-semibold">Was hast du zu Hause?</div>
            <p className="mt-1 text-sm text-gedimmt">
              Klimmzugstange, Griffe, Bänder, Kurzhanteln, Langhantel, Gewichtsweste: Mit der Angabe bekommst du zu Hause passende Übungen und Alternativen vorgeschlagen.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Link to="/profil" className="taste-akzent">
              Equipment angeben
            </Link>
            <button type="button" className="taste" onClick={() => void db.settings.update('main', { homeGear: [] })}>
              Nichts davon
            </button>
          </div>
        </div>
      )}

      {running && simple && (
        <FocusCard label="Training läuft" title={<span className="break-words">{running.templateName ?? 'Freies Workout'}</span>}>
          <p className="mt-1 text-sm">
            seit {sessionMinutes(running, now)} Min. · {setsLabel(setCounts.get(running.id) ?? 0)}
          </p>
          <Link to={`/training/${running.id}`} className="taste-dunkel mt-4 min-h-14 w-full text-base">
            <Play size={18} className="fill-white" aria-hidden /> Weiter trainieren
          </Link>
        </FocusCard>
      )}

      {running && !simple && (
        <Link to={`/training/${running.id}`} className="karte flex items-center gap-3 border-akzent bg-akzent/10 p-4 active:opacity-70">
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold uppercase tracking-wider text-akzent">Training läuft</div>
            <div className="truncate text-lg font-semibold">{running.templateName ?? 'Freies Workout'}</div>
            <div className="text-xs text-gedimmt">
              seit {sessionMinutes(running, now)} Min. · {setsLabel(setCounts.get(running.id) ?? 0)}
            </div>
          </div>
          <span className="taste-akzent">Weiter</span>
        </Link>
      )}

      {!trainFirst && sportSection}

      {!running && sportOnly && !forceTrain && (
        <section className="space-y-3">
          {sportToday.length === 0 && (
            <>
              <h2 className="ueberschrift">Heute</h2>
              <p className="karte p-4 text-sm">
                {sportDone.length > 0 ? `${sportDone.join(' und ')} ist für heute eingetragen. Kein Training im Plan.` : 'Heute steht nichts in deinem Plan. Erhol dich gut.'}
              </p>
            </>
          )}
          <button type="button" className="taste w-full text-gedimmt" onClick={() => setForceTrain(true)}>
            {sportToday.length > 0 ? 'Zusätzlich ein Workout vorschlagen' : 'Trotzdem ein Workout vorschlagen'}
          </button>
        </section>
      )}

      {!running && !(sportOnly && !forceTrain) && (
        <section className="space-y-3">
          <h2 className="ueberschrift">{trainFirst ? 'Heute im Plan' : sportToday.length > 0 ? 'Workout' : 'Was jetzt?'}</h2>

          {suggestion.status === 'skippedToday' && !forceTrain && (
            <div className="karte space-y-3 p-4">
              <p className="text-sm">
                Heute ausgelassen{todaysSkip ? ` (${REASON_LABEL[todaysSkip.reason]})` : ''}. Kein Problem, das Volumen-Fenster
                rollt weiter und die nächsten Vorschläge berücksichtigen das.
              </p>
              <button type="button" className="taste w-full" onClick={() => void unskipToday(db)}>
                Doch trainieren
              </button>
            </div>
          )}

          {(suggestion.status === 'doneToday' || suggestion.status === 'rest') && !forceTrain && !secondPlanned && (
            <div className="karte space-y-3 p-4">
              <p className="text-sm">{suggestion.note}</p>
              <button type="button" className="taste w-full" onClick={() => setForceTrain(true)}>
                {suggestion.status === 'doneToday' ? 'Zweites Workout vorschlagen' : 'Trotzdem Vorschläge zeigen'}
              </button>
            </div>
          )}

          {showOptions && (
            <>
              {!planned && placeTime}

              {suggestion.status === 'train' && suggestion.note && <p className="text-sm text-gedimmt">{suggestion.note}</p>}

              {planned && !simple && <p className="text-xs text-gedimmt">{secondPlanned ? 'Dein zweites Training heute, aus deinem Wochenplan und abgestimmt auf das erste.' : 'Die Empfehlung kommt aus deinem Wochenplan.'}</p>}

              {options.length === 0 ? (
                <p className="karte p-4 text-sm text-gedimmt">
                  Für {LOCATION_LABEL[choice.location]} und {choice.minutes} Minuten passt keine Vorlage. Gib mehr Zeit an oder starte
                  ein freies Workout.
                </p>
              ) : (
                <HeroCard simple={simple} calm={!trainFirst && sportToday.length > 0} option={options[0]} name={options[0] === planned ? plannedName : undefined} adjusted={options[0] === planned && !!todaysSlot?.assignment?.adjusted} onStart={() => void startNow(options[0])} onOpen={() => open(options[0])} />
              )}
            </>
          )}

          {!more && (
            <button type="button" className="taste w-full text-gedimmt" aria-expanded={false} onClick={() => setMoreOpen(true)}>
              Etwas anderes machen <ChevronDown size={16} aria-hidden />
            </button>
          )}

          {more && showOptions && (
            <>
              {planned && (
                <>
                  <p className="text-sm text-gedimmt">Andere Vorschläge für:</p>
                  {placeTime}
                </>
              )}
              {options.slice(1).map((o) => (
                <OptionCard key={o.template.id} option={o} onOpen={() => open(o)} />
              ))}

              {suggestion.status === 'train' &&
                (skipOpen ? (
                  <div className="karte space-y-3 p-4">
                    <p className="text-sm">Warum fällt es heute aus?</p>
                    <div className="flex flex-wrap gap-2">
                      {SKIP_REASONS.map(([reason, label]) => (
                        <button
                          key={reason}
                          type="button"
                          className="taste"
                          onClick={() => {
                            void skipToday(db, reason, options[0]?.template.id)
                            setSkipOpen(false)
                          }}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <button type="button" className="min-h-10 text-sm text-gedimmt" onClick={() => setSkipOpen(false)}>
                      Doch nicht auslassen
                    </button>
                  </div>
                ) : (
                  <button type="button" className="taste w-full text-gedimmt" onClick={() => setSkipOpen(true)}>
                    Heute auslassen
                  </button>
                ))}
            </>
          )}

          {more && (
            <div className="grid grid-cols-2 gap-2">
              <Link to="/plan" className="taste">
                Andere Vorlage
              </Link>
              <button type="button" className="taste" onClick={() => void startFree()}>
                Freies Workout
              </button>
              {profile?.some((p) => p.sport === 'calisthenics') && (
                <Link to="/skills" className="taste col-span-2">
                  Calisthenics-Workouts
                </Link>
              )}
            </div>
          )}
        </section>
      )}

      {trainFirst && sportSection}

      <DayStrip monday={week.thisWeek} now={now} slots={week.slots} sessions={history.sessions} setCounts={setCounts} settings={settings} />

      {(hasSkills || stretchGoal !== undefined || activities.length > 0 || profile?.some((p) => p.sport === 'akrobatik')) && <h2 className="ueberschrift -mb-3">Deine Sportarten</h2>}

      {simple && (
        <div className="grid grid-cols-2 gap-3">
          {hasSkills && (
            <SportTile sport="calisthenics" to="/skills" name={skillSports} highlight={!!skillReady}>
              <div className="text-sm">{skillReady ? `${skillReady.name}: bereit für die nächste Stufe` : skills.length > 0 ? `${skills.length} Skills in Arbeit` : 'Skills'}</div>
              <div className="mt-0.5 text-xs text-gedimmt">{skills.length > 0 ? skills.map((k) => k.name).join(', ') : 'Such dir einen Skill aus der Bibliothek aus.'}</div>
            </SportTile>
          )}
          {stretchGoal !== undefined && (
            <SportTile sport="stretching" to="/dehnen" name="Flexibility &amp; Mobility">
              <div className="text-sm tabular-nums">
                {stretchMinutes} / {stretchGoal} Min.
              </div>
              <div className="mt-0.5 text-xs text-gedimmt">in 7 Tagen</div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-hoch">
                <div className={`h-full rounded-full ${stretchMinutes >= stretchGoal ? 'bg-gruen' : 'bg-akzent'}`} style={{ width: `${Math.min(100, (stretchMinutes / Math.max(1, stretchGoal)) * 100)}%` }} />
              </div>
            </SportTile>
          )}
          {profile?.some((p) => p.sport === 'akrobatik') && (
            <SportTile sport="akrobatik" to="/beweglichkeit?gruppe=akrobatik" name="Akrobatik">
              <div className="text-sm">Ziele &amp; Messwerte</div>
              <div className="mt-0.5 text-xs text-gedimmt">Radschlag, Brücke, Bogengang, Needle, Scorpion</div>
            </SportTile>
          )}
          {activities.map((m) => {
            const goal = profile?.find((p) => p.sport === m.id)?.sessionsPerWeek ?? DEFAULT_SESSIONS_PER_WEEK
            const done = activityCount(history.sessions, m.id, addDays(now, -7), now)
            return (
              <SportTile
                key={m.id}
                sport={m.id}
                name={m.name}
                action={
                  <button type="button" aria-label={`${m.name} eintragen`} onClick={() => setUnit(m)} className="flex min-h-11 w-full items-center justify-center gap-1 rounded-xl bg-hoch text-sm font-semibold text-schrift active:opacity-70">
                    <Plus size={18} aria-hidden /> Eintragen
                  </button>
                }
              >
                <div className="text-sm tabular-nums">
                  {done} / {goal} Einheiten
                </div>
                <div className="mt-0.5 text-xs text-gedimmt">in 7 Tagen</div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-hoch">
                  <div className={`h-full rounded-full ${done >= goal ? 'bg-gruen' : 'bg-akzent'}`} style={{ width: `${Math.min(100, (done / goal) * 100)}%` }} />
                </div>
              </SportTile>
            )
          })}
          {activities.length > 0 && profile?.some((p) => p.sport === 'pole') && (
            <SportTile sport="pole" to="/pole" name="Pole Dance">
              <div className="text-sm">{(settings.poleFigures ?? []).length > 0 ? `Figuren: ${(settings.poleFigures ?? []).length} in Arbeit` : 'Figuren'}</div>
              <div className="mt-0.5 text-xs text-gedimmt">Zeichnung, Hinweise, dein Stand je Seite</div>
            </SportTile>
          )}
          {activities
            .filter((m) => (sharedWorkouts ?? []).some((t) => t.sports?.includes(m.id)))
            .map((m) => {
              const list = (sharedWorkouts ?? []).filter((t) => t.sports?.includes(m.id))
              return (
                <SportTile key={`w-${m.id}`} sport={m.id} to={`/workouts/${m.id}`} name={m.name}>
                  <div className="text-sm">{list.length} Workouts</div>
                  <div className="mt-0.5 text-xs text-gedimmt">{[...new Set(list.map((t) => t.category ?? 'Workouts'))].join(', ')}</div>
                </SportTile>
              )
            })}
        </div>
      )}
      {simple && activities.length > 0 && (
        <section className="space-y-3">
          {sport.count > 0 && (
            <p className="text-xs text-gedimmt tabular-nums">
              Letzte 7 Tage: {sport.minutes} Min.
              {sport.kcalActive > 0 ? `, ca. ${sport.kcalActive} kcal aktiv (${sport.kcalTotal} gesamt)` : ''}
              {sport.withoutWeight > 0 ? '. Für die Kalorien fehlt das Körpergewicht (Profil).' : '.'}{' '}
              <Link to="/stats" className="underline">
                Belastung je Muskel
              </Link>
            </p>
          )}
          {unit ? (
            <div className="karte space-y-3 border-akzent p-4">
              <div className="font-semibold">{unit.name}</div>
              <ActivityForm
                module={unit}
                minutes={unit.activity!.defaultMinutes}
                day={today}
                maxDay={today}
                onCancel={() => setUnit(null)}
                onSubmit={async (v) => {
                  // heute: gerade zu Ende gegangen; an früheren Tagen: abends
                  const start = v.day === today ? new Date(now.getTime() - v.minutes * 60_000) : new Date(`${v.day}T19:00:00`)
                  await logActivity(db, unit.id, { start, minutes: v.minutes, intensity: v.intensity, effort: v.effort, strained: v.strained })
                  setUnit(null)
                }}
              />
            </div>
          ) : null}
        </section>
      )}

      {!simple && (
        <>
      {hasSkills && (
        <section className="space-y-3">
          <Link to="/skills" className={`karte flex min-h-14 items-center gap-3 px-4 py-3 active:opacity-70 ${skillReady ? 'border-gruen' : ''}`}>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-akzent">{skillSports}</div>
              <div className="mt-0.5 font-medium">{skillReady ? `${skillReady.name}: bereit für die nächste Stufe` : skills.length > 0 ? `Skills: ${skills.length} mit Stufen` : 'Skills'}</div>
              <div className="mt-0.5 truncate text-xs text-gedimmt">{skills.length > 0 ? skills.map((s) => s.name).join(', ') : 'Such dir einen Skill aus der Bibliothek aus.'}</div>
            </div>
            <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
          </Link>
        </section>
      )}

      {stretchGoal !== undefined && (
        <section className="space-y-3">
          <Link to="/dehnen" className="karte flex min-h-14 items-center gap-3 px-4 py-3 active:opacity-70">
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-akzent">Flexibility &amp; Mobility</div>
              <div className="mt-0.5 flex items-baseline justify-between gap-3">
                <span className="font-medium">Minuten</span>
                <span className="text-xs tabular-nums text-gedimmt">
                  {stretchMinutes} / {stretchGoal} Min. in 7 Tagen
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-hoch">
                <div
                  className={`h-full rounded-full ${stretchMinutes >= stretchGoal ? 'bg-gruen' : 'bg-akzent'}`}
                  style={{ width: `${Math.min(100, (stretchMinutes / Math.max(1, stretchGoal)) * 100)}%` }}
                />
              </div>
            </div>
            <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
          </Link>
        </section>
      )}

      {profile?.some((p) => p.sport === 'akrobatik') && (
        <section className="space-y-3">
          <Link to="/beweglichkeit?gruppe=akrobatik" className="karte flex min-h-14 items-center gap-3 px-4 py-3 active:opacity-70">
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-akzent">Akrobatik</div>
              <div className="mt-0.5 font-medium">Ziele &amp; Messwerte</div>
              <div className="mt-0.5 text-xs text-gedimmt">Radschlag, Brücke, Bogengang, Needle, Scorpion</div>
            </div>
            <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
          </Link>
        </section>
      )}

      {activities.length > 0 && (
        <section className="space-y-3">
          {activities.map((m) => {
            const goal = profile?.find((p) => p.sport === m.id)?.sessionsPerWeek ?? DEFAULT_SESSIONS_PER_WEEK
            const done = activityCount(history.sessions, m.id, addDays(now, -7), now)
            return (
              <div key={m.id} className="karte flex min-h-14 items-center gap-3 py-3 pl-4 pr-2">
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-akzent">{m.name}</div>
                  <div className="mt-0.5 flex items-baseline justify-between gap-3">
                    <span className="font-medium">Einheiten</span>
                    <span className="text-xs tabular-nums text-gedimmt">
                      {done} / {goal} in 7 Tagen
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-hoch">
                    <div className={`h-full rounded-full ${done >= goal ? 'bg-gruen' : 'bg-akzent'}`} style={{ width: `${Math.min(100, (done / goal) * 100)}%` }} />
                  </div>
                </div>
                <button type="button" aria-label={`${m.name} eintragen`} onClick={() => setUnit(m)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-hoch text-akzent active:opacity-70">
                  <Plus size={20} aria-hidden />
                </button>
              </div>
            )
          })}
          {profile?.some((p) => p.sport === 'pole') && (
            <Link to="/pole" className="karte flex min-h-14 items-center gap-3 px-4 py-3 active:opacity-70">
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-akzent">Pole Dance</div>
                <div className="mt-0.5 font-medium">
                  {(settings.poleFigures ?? []).length > 0 ? `Figuren: ${(settings.poleFigures ?? []).length} in Arbeit` : 'Figuren'}
                </div>
                <div className="mt-0.5 truncate text-xs text-gedimmt">Bibliothek mit Zeichnung und Hinweisen, dein Stand je Seite, passende Workouts.</div>
              </div>
              <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
            </Link>
          )}
          {activities
            .filter((m) => (sharedWorkouts ?? []).some((t) => t.sports?.includes(m.id)))
            .map((m) => {
              const list = (sharedWorkouts ?? []).filter((t) => t.sports?.includes(m.id))
              return (
                <Link key={m.id} to={`/workouts/${m.id}`} className="karte flex min-h-14 items-center gap-3 px-4 py-3 active:opacity-70">
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-akzent">{m.name}</div>
                    <div className="mt-0.5 font-medium">{[...new Set(list.map((t) => t.category ?? 'Workouts'))].join(', ')}</div>
                    <div className="mt-0.5 text-xs text-gedimmt">{list.length} Workouts für Kraft und Beweglichkeit</div>
                  </div>
                  <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
                </Link>
              )
            })}
          {sport.count > 0 && (
            <p className="text-xs text-gedimmt tabular-nums">
              Letzte 7 Tage: {sport.minutes} Min.
              {sport.kcalActive > 0 ? `, ca. ${sport.kcalActive} kcal aktiv (${sport.kcalTotal} gesamt)` : ''}
              {sport.withoutWeight > 0 ? '. Für die Kalorien fehlt das Körpergewicht (Profil).' : '.'}{' '}
              <Link to="/stats" className="underline">
                Belastung je Muskel
              </Link>
            </p>
          )}
          {unit ? (
            <div className="karte space-y-3 border-akzent p-4">
              <div className="font-semibold">{unit.name}</div>
              <ActivityForm
                module={unit}
                minutes={unit.activity!.defaultMinutes}
                day={today}
                maxDay={today}
                onCancel={() => setUnit(null)}
                onSubmit={async (v) => {
                  // heute: gerade zu Ende gegangen; an früheren Tagen: abends
                  const start = v.day === today ? new Date(now.getTime() - v.minutes * 60_000) : new Date(`${v.day}T19:00:00`)
                  await logActivity(db, unit.id, { start, minutes: v.minutes, intensity: v.intensity, effort: v.effort, strained: v.strained })
                  setUnit(null)
                }}
              />
            </div>
          ) : null}
        </section>
      )}

        </>
      )}

      {simple && (
        <details className="karte">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 text-sm font-semibold [&::-webkit-details-marker]:hidden">
            Volumen, letzte 7 Tage
            <ChevronDown size={16} className="shrink-0 text-gedimmt" aria-hidden />
          </summary>
          <div className="space-y-3 px-4 pb-4">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center text-xs text-gedimmt">
                Was heißt das?
                <TermInfo term="volumen" />
              </span>
              <div className="flex shrink-0 rounded-lg bg-hoch p-0.5" role="group" aria-label="Ansicht">
                {(
                  [
                    ['body', 'Körper'],
                    ['bars', 'Balken'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={volumeView === id}
                    onClick={() => {
                      setVolumeView(id)
                      localStorage.setItem('pumpi.volumen', id)
                    }}
                    className={`min-h-9 rounded-md px-3 text-xs font-semibold ${volumeView === id ? 'bg-akzent text-grund' : 'text-gedimmt'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            {volumeView === 'body' ? <MuscleMap muscles={suggestion.volume.muscles} targets={targets} sport={sport.muscles} /> : <VolumeBars targets={targets} groups={suggestion.volume.groups} direct={suggestion.volume.direct} />}
            {deload && <p className="text-xs text-gedimmt">Deload-Woche: Diese Sätze zählen nicht mit, rote Balken sind jetzt in Ordnung.</p>}
            <p className="flex items-center text-xs text-gedimmt">
              Block {block.blockNo} · {block.done} von {block.length} Trainings
              <TermInfo term="block" />
            </p>
          </div>
        </details>
      )}

      <section className={simple ? 'hidden' : 'space-y-3'}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="ueberschrift">Volumen, letzte 7 Tage</h2>
          <div className="flex shrink-0 rounded-lg bg-hoch p-0.5" role="group" aria-label="Ansicht">
            {(
              [
                ['body', 'Körper'],
                ['bars', 'Balken'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={volumeView === id}
                onClick={() => {
                  setVolumeView(id)
                  localStorage.setItem('pumpi.volumen', id)
                }}
                className={`min-h-9 rounded-md px-3 text-xs font-semibold ${volumeView === id ? 'bg-akzent text-grund' : 'text-gedimmt'}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="karte p-4">
          {volumeView === 'body' ? (
            <MuscleMap muscles={suggestion.volume.muscles} targets={targets} sport={sport.muscles} />
          ) : (
            <VolumeBars targets={targets} groups={suggestion.volume.groups} direct={suggestion.volume.direct} />
          )}
          {deload && <p className="mt-4 text-xs text-gedimmt">Deload-Woche: Diese Sätze zählen nicht mit, rote Balken sind jetzt in Ordnung.</p>}
        </div>
      </section>

    </div>
  )
}
