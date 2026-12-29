import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, Check, ChevronDown, Flame, MoreVertical, Plus, Star, Timer } from 'lucide-react'
import { Fragment, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useActiveExercises, useExerciseMap, useFlexExercises, useSettings } from '../../db/hooks.ts'
import { db } from '../../db/schema.ts'
import {
  abortSession,
  addExercise,
  addSet,
  finishSession,
  logSet,
  replaceExercise,
  saveNotes,
  setLogId,
  setFeel,
  setFlexEasier,
  setRir,
  setWarmup,
  skipExercise,
  toggleWarmupItem,
  unlogSet,
} from '../../db/sessions.ts'
import { toggleFlexLock } from '../../db/flexGoals.ts'
import { setExerciseMute } from '../../db/mute.ts'
import { setFavorite } from '../../db/exercises.ts'
import { MUTE_ALWAYS, MUTE_WEEKS, muteState, muteUntil } from '../../engine/mute.ts'
import { deloadWeight } from '../../engine/block.ts'
import { FEEL_LABEL, FLEX_SWITCH_SECONDS, METHOD_LABEL, PHASE_LABEL, flexRest, isFlexSession } from '../../engine/flex.ts'
import { PLATEAU_TEXT, deloadHint, exerciseHistory, formatKg, hint, isPlateau, lastPerformance, prefill, weightStep, type SetValues } from '../../engine/progression.ts'
import { REST_GUIDE, REST_SOURCE, clampRest, formatRest } from '../../engine/rest.ts'
import { groupBySuperset, roundComplete } from '../../engine/superset.ts'
import { DEFAULT_WARMUP_MINUTES, rampWeights, suggestWarmup, warmupMinutes } from '../../engine/warmup.ts'
import type { Exercise, PlannedExercise, Session, SetLog, WarmupItem } from '../../types.ts'
import { cancelBeep, scheduleBeep, scheduleBeeps } from '../../ui/beep.ts'
import { setsLabel } from '../../ui/labels.ts'
import { askNotifyPermission, clearRestNotification, notifySupported } from '../../ui/notify.ts'
import Stepper from '../../ui/Stepper.tsx'
import TermInfo from '../../ui/Term.tsx'
import { useWakeLock } from '../../ui/useWakeLock.ts'
import InfoButton from '../../ui/ExerciseInfo.tsx'
import ReplaceSheet from './ReplaceSheet.tsx'
import RestTimer from './RestTimer.tsx'
import Stopwatch from './Stopwatch.tsx'
import SessionSummary from './SessionSummary.tsx'

const RIR_CHOICES = [0, 1, 2, 3]
const FEEL_CHOICES = [1, 2, 3] as const
/** Sekunden Vorlauf, um in die Position zu kommen, bevor die Stoppuhr läuft */
const CLOCK_LEAD = 3

/** Warm-up-Schritte auf Zeit bekommen eine Uhr: der lockere Teil am Anfang und alles mit Sekunden-Vorgabe. */
const isTimed = (item: WarmupItem) => item.kind === 'puls' || item.dose.endsWith('Sek.')

/** Eine laufende Stoppuhr: für einen Satz auf Zeit oder einen Schritt im Warm-up. */
type Clock = { startAt: number; target: number; label: string } & (
  | { kind: 'set'; block: PlannedExercise[]; p: PlannedExercise; setNumber: number; values: SetValues; countdown?: boolean; side?: 1 | 2 }
  | { kind: 'warm'; itemId: string }
)

function weightLabel(ex: Exercise): string {
  if (ex.equipment === 'vest') return 'Weste kg'
  if (ex.equipment === 'bodyweight') return 'Zusatz kg'
  return 'kg'
}

function repText(p: PlannedExercise, ex: Exercise): string {
  if (p.amrap) return `${p.sets}×max`
  const range = ex.flex && p.repMin === p.repMax ? `${p.repMin}` : `${p.repMin}–${p.repMax}`
  return `${p.sets}×${range}${ex.unit === 'seconds' ? ' Sek.' : ''}${ex.flex?.sides ? ' je Seite' : ''}`
}

/** Kurzer Hinweis unter einer Flexibility-Übung: die Methoden statt der Progression nach Gewicht. */
function flexHint(ex: Exercise): string {
  return (ex.flex?.methods ?? []).slice(0, 2).map((m) => METHOD_LABEL[m]).join(' · ')
}

function Elapsed({ startedAt }: { startedAt: string }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(i)
  }, [])
  const total = Math.max(0, Math.floor((now - new Date(startedAt).getTime()) / 1000))
  return (
    <span className="tabular-nums">
      {Math.floor(total / 60)}:{String(total % 60).padStart(2, '0')}
    </span>
  )
}

export default function SessionPage() {
  const { id } = useParams()
  const session = useLiveQuery(() => (id ? db.sessions.get(id).then((s) => s ?? null) : null), [id])
  // ein beendetes Training nachträglich korrigieren: dieselbe Ansicht wie im Training, ohne Uhr und Pause
  const [editing, setEditing] = useState(false)
  if (session === undefined) return null
  if (session === null) {
    return (
      <div className="space-y-4">
        <Link to="/" className="taste">
          <ArrowLeft size={18} /> Start
        </Link>
        <p className="text-sm text-gedimmt">Dieses Training gibt es nicht.</p>
      </div>
    )
  }
  if (session.status === 'running') return <RunningSession session={session} />
  if (editing && !session.activity && !session.stretch) return <RunningSession session={session} onDone={() => setEditing(false)} />
  return <SessionSummary session={session} onEdit={() => setEditing(true)} />
}

/** Das laufende Training. Mit `onDone` dient dieselbe Ansicht dazu, ein beendetes Training zu korrigieren. */
function RunningSession({ session, onDone }: { session: Session; onDone?: () => void }) {
  const editing = !!onDone
  const navigate = useNavigate()
  const exercises = useExerciseMap()
  const flexSession = isFlexSession(session)
  const kraftExercises = useActiveExercises()
  const flexExercises = useFlexExercises()
  // ein Flexibility-Workout wählt nur aus den Übungen des Stretching-Moduls, alles andere aus dem gewohnten Bestand
  const selectable = flexSession ? flexExercises : kraftExercises
  const settings = useSettings()
  const logs = useLiveQuery(() => db.setLogs.where('sessionId').equals(session.id).toArray(), [session.id])
  const idsKey = session.plannedExercises.map((p) => p.exerciseId).join('|')
  const history = useLiveQuery(
    () => db.setLogs.where('exerciseId').anyOf(session.plannedExercises.map((p) => p.exerciseId)).toArray(),
    [idsKey],
  )

  const [drafts, setDrafts] = useState<Record<string, SetValues>>({})
  const [rest, setRest] = useState<number | null>(null)
  const [menuFor, setMenuFor] = useState<string | null>(null)
  const [replaceFor, setReplaceFor] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [confirmAbort, setConfirmAbort] = useState(false)
  const [notes, setNotes] = useState(session.notes ?? '')
  // Satz, dessen RIR gerade nachgetragen wird (der zuletzt geloggte zeigt die Auswahl von selbst)
  const [rirFor, setRirFor] = useState<string | null>(null)
  const [restOpen, setRestOpen] = useState(false)
  // Warm-up auf- oder zugeklappt; ohne eigene Wahl klappt es zu, sobald alles abgehakt ist
  const [warmOpen, setWarmOpen] = useState<boolean | null>(null)
  const [clock, setClock] = useState<Clock | null>(null)
  // Einfache Ansicht: welche Übung (bzw. welcher Supersatz) der Nutzer selbst aufgeklappt hat. Reiner Anzeige-Zustand.
  // einfache Ansicht: die sichtbare Beschwerden-Taste fragt erst nach, damit ein Fehltipp nichts sperrt
  const [askLock, setAskLock] = useState<string | null>(null)
  const [picked, setPicked] = useState<{ index: number; wasDone: boolean } | null>(null)

  useWakeLock(!editing)
  useEffect(() => cancelBeep, [])

  const skipped = useMemo(() => new Set(session.skippedExerciseIds ?? []), [session.skippedExerciseIds])
  const blocks = useMemo(() => groupBySuperset(session.plannedExercises), [session.plannedExercises])
  const logById = useMemo(() => new Map((logs ?? []).map((l) => [l.id, l])), [logs])
  const lastLog = useMemo(() => (logs ?? []).reduce<SetLog | undefined>((a, l) => (!a || l.loggedAt > a.loggedAt ? l : a), undefined), [logs])

  // Der zuletzt geloggte Satz samt RIR-Auswahl bleibt sichtbar, auch wenn die Pausen-Leiste den Platz darunter nimmt.
  const lastLogId = lastLog?.id
  const resting = rest !== null
  useEffect(() => {
    if (!lastLogId) return
    const frame = requestAnimationFrame(() => document.getElementById(`rir-${lastLogId}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }))
    return () => cancelAnimationFrame(frame)
  }, [lastLogId, resting])

  if (!exercises || !logs || !history) return null

  const askNotify = !editing && notifySupported() && Notification.permission === 'default' && settings !== undefined && !settings.notifyAsked
  const restSeconds = settings?.restSeconds ?? 75
  const todayFor = (exerciseId: string) => logs.filter((l) => l.exerciseId === exerciseId)
  const lastFor = (exerciseId: string) => lastPerformance(history, exerciseId, session.id)
  const deloadMode = settings?.deloadMode ?? 'oneSet'
  const earlier = history.filter((l) => l.sessionId !== session.id)
  const allDone = session.plannedExercises
    .filter((p) => !skipped.has(p.exerciseId))
    .every((p) => todayFor(p.exerciseId).length >= p.sets)

  function startRest(seconds: number) {
    setRest(Date.now() + seconds * 1000)
    if (settings?.restSound !== false) scheduleBeep(seconds)
  }
  function stopRest() {
    setRest(null)
    cancelBeep()
    if (settings?.restNotify) void clearRestNotification()
  }

  /** Startet die Stoppuhr: Ton beim Loslaufen und beim Ziel. Eine laufende Pause endet. */
  function startClock(next: Omit<Extract<Clock, { kind: 'set' }>, 'startAt'> | Omit<Extract<Clock, { kind: 'warm' }>, 'startAt'>, lead = CLOCK_LEAD) {
    stopRest()
    if (settings?.restSound !== false) scheduleBeeps([lead, lead + next.target])
    setClock({ ...next, startAt: Date.now() + lead * 1000 } as Clock)
  }
  function closeClock() {
    cancelBeep()
    setClock(null)
  }
  /** Uhr gestoppt oder abgelaufen: die Zeit wird als Satz eingetragen bzw. der Warm-up-Schritt abgehakt. */
  function clockDone(seconds: number) {
    const c = clock
    if (!c) return
    closeClock()
    if (c.kind === 'warm') {
      if (!session.warmup?.done.includes(c.itemId)) void toggleWarmupItem(db, session.id, c.itemId)
    } else if (c.side === 1 && seconds > 0) {
      // beidseitige Halteübung: nach der ersten Seite läuft die zweite von selbst an, eingetragen wird danach ein Satz
      const { startAt: _startAt, ...same } = c
      startClock({ ...same, side: 2, target: seconds, values: { ...c.values, reps: seconds }, label: c.label.replace(/^Links · /, 'Rechts · ') }, FLEX_SWITCH_SECONDS)
    } else if (seconds > 0 && !logById.has(setLogId(session.id, c.p.exerciseId, c.setNumber))) {
      void toggleSet(c.block, c.p, c.setNumber, { ...c.values, reps: seconds })
    }
  }

  async function toggleSet(block: PlannedExercise[], p: PlannedExercise, setNumber: number, values: SetValues) {
    // von Hand abgehakt, während die Stoppuhr läuft: die Uhr ist damit erledigt
    if (clock) closeClock()
    const logId = setLogId(session.id, p.exerciseId, setNumber)
    if (logById.has(logId)) {
      await unlogSet(db, logId)
      return
    }
    // nachgetragene Sätze gehören zeitlich zum Training, nicht zu heute: sonst zählten sie im falschen Wochenfenster
    await logSet(db, session, p.exerciseId, setNumber, values, editing ? new Date(session.endedAt ?? session.startedAt) : undefined)
    setRirFor(null)
    if (editing) return
    const done = new Map<string, number>()
    for (const l of logs ?? []) done.set(l.exerciseId, (done.get(l.exerciseId) ?? 0) + 1)
    done.set(p.exerciseId, (done.get(p.exerciseId) ?? 0) + 1)
    const active = block.filter((e) => !skipped.has(e.exerciseId))
    const workoutDone = session.plannedExercises
      .filter((e) => !skipped.has(e.exerciseId))
      .every((e) => (done.get(e.exerciseId) ?? 0) >= e.sets)
    // Flexibility-Übungen bringen ihre eigene, kurze Pause mit; die eingestellte Satzpause gilt fürs Krafttraining
    const flexEx = exercises?.get(p.exerciseId)?.flex ? exercises.get(p.exerciseId) : undefined
    const pause = flexEx ? flexRest(flexEx) : restSeconds
    if (!workoutDone && pause > 0 && roundComplete(active, done, setNumber)) startRest(pause)
    else stopRest()
  }

  async function finish() {
    await saveNotes(db, session.id, notes)
    await finishSession(db, session.id)
    stopRest()
  }

  async function done() {
    await saveNotes(db, session.id, notes)
    onDone?.()
  }

  async function abort() {
    stopRest()
    const result = await abortSession(db, session.id)
    if (result === 'deleted') navigate('/', { replace: true })
  }

  const replaceOriginal = replaceFor ? exercises.get(replaceFor) : undefined

  const warm = editing ? undefined : session.warmup
  const warmLeft = warm ? warm.items.filter((i) => !warm.done.includes(i.id)) : []
  const warmShown = warmOpen ?? warmLeft.length > 0

  async function addWarmup() {
    const minutes = settings?.warmup?.minutes ?? DEFAULT_WARMUP_MINUTES
    const items = suggestWarmup({ list: session.plannedExercises, exercises: exercises!, location: session.location, homeGear: settings?.homeGear, minutes })
    await setWarmup(db, session.id, items)
    await db.settings.update('main', { warmup: { on: true, minutes } })
  }

  /** Bei leichten Sätzen mit bekanntem Gewicht vom letzten Mal: die Kilos gleich dazu. */
  function rampText(exerciseId: string | undefined, sets: number | undefined): string | undefined {
    const ex = exerciseId ? exercises!.get(exerciseId) : undefined
    if (!ex || !['barbell', 'dumbbell', 'machine', 'cable'].includes(ex.equipment)) return undefined
    const top = Math.max(0, ...lastFor(ex.id).map((l) => l.weightKg))
    const [first, second] = rampWeights(top, weightStep(ex), sets ?? 1)
    if (!first) return undefined
    return `${formatKg(first)} kg × 8${second ? `, dann ${formatKg(second)} kg × 4` : ''}`
  }

  // Einfache Ansicht: eine Übung im Fokus, die übrigen als kompakte Zeilen. Beim nachträglichen Bearbeiten bleibt alles offen.
  const focusOn = settings?.simpleView === true && !editing
  const exerciseDone = (p: PlannedExercise) => skipped.has(p.exerciseId) || todayFor(p.exerciseId).length >= p.sets
  const blockDone = (b: PlannedExercise[]) => b.every(exerciseDone)
  const firstOpen = blocks.findIndex((b) => !blockDone(b))
  // die eigene Wahl gilt, solange die Übung offen ist oder schon fertig war, als man sie antippte; wird sie fertig, geht es zur nächsten offenen
  const pickedValid = picked !== null && picked.index < blocks.length && (picked.wasDone || !blockDone(blocks[picked.index]))
  const focusIndex = pickedValid ? picked.index : firstOpen
  // der zuletzt geloggte Satz bleibt sichtbar, bis RIR bzw. Intensität eingetragen ist oder der nächste Satz kommt
  const lastUnrated = lastLog && (exercises.get(lastLog.exerciseId)?.flex ? lastLog.feel === undefined : lastLog.rir === undefined)
  const ratingIndex = lastUnrated ? blocks.findIndex((b) => b.some((p) => p.exerciseId === lastLog.exerciseId)) : -1
  const active = session.plannedExercises.filter((p) => !skipped.has(p.exerciseId))
  const doneCount = active.filter((p) => todayFor(p.exerciseId).length >= p.sets).length
  const focusIds = new Set((blocks[focusIndex] ?? []).map((p) => p.exerciseId))
  const focusPhase = blocks[focusIndex]?.[0].phase

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        {editing ? (
          <button type="button" onClick={() => void done()} aria-label="Bearbeiten beenden" className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center text-gedimmt">
            <ArrowLeft size={22} aria-hidden />
          </button>
        ) : (
          <Link to="/" aria-label="Zur Startseite, das Training läuft weiter" className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center text-gedimmt">
            <ArrowLeft size={22} aria-hidden />
          </Link>
        )}
        <div className="min-w-0 flex-1">
          <h1 className={`${focusOn ? 'break-words' : 'truncate'} text-xl font-bold`}>{session.templateName ?? 'Freies Workout'}</h1>
          <div className="text-xs text-gedimmt">
            {session.isDeload && <span className="font-semibold text-akzent">Deload · </span>}
            {editing ? (
              <>Bearbeiten · {new Date(session.startedAt).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' })}</>
            ) : (
              <>
                Läuft seit <Elapsed startedAt={session.startedAt} />
              </>
            )}{' '}
            · {setsLabel(logs.length)}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setRestOpen(!restOpen)}
          aria-expanded={restOpen}
          aria-label={`Pause einstellen, aktuell ${restSeconds > 0 ? formatRest(restSeconds) : 'aus'}`}
          className={`${editing ? 'hidden' : 'flex'} min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-hoch px-3 text-sm font-semibold tabular-nums text-gedimmt`}
        >
          <Timer size={16} aria-hidden /> {restSeconds > 0 ? formatRest(restSeconds) : 'aus'}
        </button>
      </div>

      {askNotify && (
        <div className="karte space-y-3 p-4">
          <p className="text-sm">
            Mitteilung zeigen, solange das Training läuft? Wechselst du die App, bringt dich ein Tipp darauf wieder hierher.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              className="taste-akzent"
              onClick={async () => {
                await askNotifyPermission()
                await db.settings.update('main', { notifyAsked: true })
              }}
            >
              Erlauben
            </button>
            <button type="button" className="taste" onClick={() => void db.settings.update('main', { notifyAsked: true })}>
              Nein danke
            </button>
          </div>
        </div>
      )}

      {restOpen && (
        <div className="karte space-y-3 p-4">
          <div>
            <div className="mb-1.5 text-sm">Pause nach einem Satz bzw. Supersatz (Sekunden)</div>
            <div className="flex">
              <Stepper value={restSeconds} step={15} label="Pause in Sekunden" onChange={(v) => void db.settings.update('main', { restSeconds: clampRest(v) })} />
            </div>
            <p className="mt-1.5 text-xs text-gedimmt">Ohne Obergrenze: Tippe auf die Zahl für einen beliebigen Wert. 0 schaltet den Timer ab. Gilt ab der nächsten Pause.</p>
          </div>
          <ul className="space-y-1 text-sm">
            {REST_GUIDE.map((g) => (
              <li key={g.label} className="flex justify-between gap-3">
                <span className="text-gedimmt">{g.label}</span>
                <span className="shrink-0 font-semibold tabular-nums">{g.range}</span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-gedimmt">{REST_SOURCE}</p>
        </div>
      )}

      {warm && (
        <div className="karte">
          <button type="button" onClick={() => setWarmOpen(!warmShown)} aria-expanded={warmShown} className="flex min-h-12 w-full items-center gap-2 px-3 text-left">
            <Flame size={16} className={warmLeft.length === 0 ? 'text-gruen' : 'text-akzent'} aria-hidden />
            <span className="flex-1 font-semibold">{warmLeft.length === 0 ? 'Warm-up erledigt' : 'Warm-up'}</span>
            <span className="text-xs tabular-nums text-gedimmt">
              {warm.done.length}/{warm.items.length} · ca. {warmupMinutes(warm.items)} Min.
            </span>
            <ChevronDown size={16} className={`text-gedimmt ${warmShown ? 'rotate-180' : ''}`} aria-hidden />
          </button>
          {warmShown && (
            <div className="divide-y divide-rand border-t border-rand">
              {warm.items.map((item) => {
                const checked = warm.done.includes(item.id)
                const kilos = item.kind === 'ramp' ? rampText(item.exerciseId, item.rampSets) : undefined
                return (
                  <div key={item.id} className="flex items-center gap-2 p-2.5">
                    <div className={`min-w-0 flex-1 ${checked ? 'opacity-50' : ''}`}>
                      <div className="font-medium leading-snug">
                        {item.name} <span className="whitespace-nowrap text-sm font-semibold tabular-nums text-gedimmt">· {item.dose}</span>
                      </div>
                      {!checked && <p className="mt-0.5 text-xs text-gedimmt">{kilos ? `${kilos}. Weit weg von anstrengend.` : item.hint}</p>}
                    </div>
                    {!checked && isTimed(item) && (
                      <button
                        type="button"
                        aria-label={`Stoppuhr für ${item.name} starten`}
                        onClick={() => startClock({ kind: 'warm', itemId: item.id, target: item.seconds, label: item.name })}
                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-rand bg-hoch text-akzent active:opacity-70"
                      >
                        <Timer size={20} aria-hidden />
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label={`${item.name} ${checked ? 'zurücknehmen' : 'fertig'}`}
                      aria-pressed={checked}
                      onClick={() => void toggleWarmupItem(db, session.id, item.id)}
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${checked ? 'bg-gruen text-grund' : item === warmLeft[0] ? 'bg-akzent text-grund' : 'border border-rand bg-hoch text-gedimmt'} active:opacity-70`}
                    >
                      <Check size={22} strokeWidth={3} aria-hidden />
                    </button>
                  </div>
                )
              })}
              <button type="button" onClick={() => void setWarmup(db, session.id, undefined)} className="min-h-10 w-full text-xs text-gedimmt">
                Warm-up weglassen
              </button>
            </div>
          )}
        </div>
      )}
      {!editing && !flexSession && !session.warmup && logs.length === 0 && session.plannedExercises.length > 0 && (
        <button type="button" onClick={() => void addWarmup()} className="taste w-full text-gedimmt">
          <Flame size={18} aria-hidden /> Warm-up hinzufügen
        </button>
      )}

      {focusOn && active.length > 0 && (
        <div className="space-y-1.5" aria-label="Fortschritt im Workout">
          <div className="flex gap-1" aria-hidden>
            {active.map((p) => (
              <span
                key={p.exerciseId}
                className={`h-1.5 flex-1 rounded-full ${todayFor(p.exerciseId).length >= p.sets ? 'bg-gruen' : focusIds.has(p.exerciseId) ? 'bg-akzent' : 'bg-hoch'}`}
              />
            ))}
          </div>
          <p className="text-sm text-gedimmt">
            <span className="font-semibold tabular-nums text-schrift">
              {doneCount} von {active.length}
            </span>{' '}
            Übungen fertig
            {flexSession && focusPhase && <> · Phase: {PHASE_LABEL[focusPhase]}</>}
          </p>
        </div>
      )}

      {blocks.map((block, i) => (
        <Fragment key={i}>
        {block[0].phase && block[0].phase !== blocks[i - 1]?.[0].phase && <h2 className="ueberschrift pt-1">{PHASE_LABEL[block[0].phase]}</h2>}
        {focusOn && i !== focusIndex && i !== ratingIndex ? (
          <button
            type="button"
            onClick={() => setPicked({ index: i, wasDone: blockDone(block) })}
            aria-expanded={false}
            className={`karte block w-full text-left active:opacity-70 ${block.length > 1 ? 'border-l-4 border-l-akzent' : ''}`}
          >
            {block.length > 1 && <span className="block px-3 pt-2 text-xs font-semibold text-akzent">Supersatz {block[0].supersetGroup}</span>}
            {block.map((p) => {
              const ex = exercises.get(p.exerciseId)
              if (!ex) return null
              const count = todayFor(p.exerciseId).length
              const isSkipped = skipped.has(p.exerciseId)
              const complete = !isSkipped && count >= p.sets
              return (
                <span key={p.exerciseId} className="flex min-h-12 items-center gap-2 px-3 py-2">
                  <span className={`min-w-0 flex-1 font-medium leading-snug ${isSkipped ? 'line-through opacity-50' : ''}`}>{ex.name}</span>
                  <span className={`shrink-0 whitespace-nowrap text-sm tabular-nums ${complete ? 'font-semibold text-gruen' : 'text-gedimmt'}`}>
                    {isSkipped ? 'Übersprungen' : `${count} von ${p.sets} Sätzen`}
                  </span>
                  {complete ? <Check size={18} strokeWidth={3} className="shrink-0 text-gruen" aria-hidden /> : <ChevronDown size={18} className="shrink-0 text-gedimmt" aria-hidden />}
                </span>
              )
            })}
          </button>
        ) : (
        <div className={`karte ${block.length > 1 ? 'border-l-4 border-l-akzent' : ''}`}>
          {block.length > 1 && (
            <div className="flex items-center px-3 pt-2 text-[11px] font-semibold uppercase tracking-wider text-akzent">
              Supersatz {block[0].supersetGroup}
              {settings?.simpleView === true && <TermInfo term="supersatz" className="-my-2" />}
            </div>
          )}
          <div className="divide-y divide-rand">
            {block.map((p) => {
              const ex = exercises.get(p.exerciseId)
              if (!ex) return null
              const today = todayFor(p.exerciseId)
              const last = lastFor(p.exerciseId)
              const isSkipped = skipped.has(p.exerciseId)
              const rows = Math.max(p.sets, ...today.map((l) => l.setNumber))
              const original = p.substitutedFrom ? exercises.get(p.substitutedFrom) : undefined
              const easier = session.flexEasier?.includes(p.exerciseId) ?? false
              return (
                <section key={p.exerciseId} className="p-2.5" aria-label={ex.name}>
                  <div className="flex items-start gap-2">
                    <div className={`min-w-0 flex-1 ${isSkipped ? 'opacity-50' : ''}`}>
                      <h2 className={`font-semibold leading-snug ${focusOn ? 'text-xl' : ''}`}>
                        <span className={isSkipped ? 'line-through' : ''}>{ex.name}</span>
                        {ex.isStaple && <Star size={13} className="mb-0.5 ml-1.5 inline fill-akzent text-akzent" aria-label="Favorit" />}
                      </h2>
                      {original && <p className="text-xs text-gedimmt">statt {original.name}</p>}
                      <p className="mt-0.5 text-xs text-gedimmt">
                        <span className="font-semibold tabular-nums text-schrift">{repText(p, ex)}</span>
                        {' · '}
                        {isSkipped ? 'Übersprungen' : editing ? 'Haken setzen für gemachte Sätze, Haken antippen zum Zurücknehmen' : ex.flex ? flexHint(ex) : session.isDeload ? deloadHint(deloadMode, last) : hint(p, ex, last).text}
                      </p>
                      {!isSkipped && !editing && ex.flex?.easier && (
                        <div className="mt-1.5">
                          <button
                            type="button"
                            aria-pressed={easier}
                            onClick={() => void setFlexEasier(db, session.id, p.exerciseId, !easier)}
                            className={`inline-flex min-h-9 items-center rounded-full border px-3 text-xs font-semibold ${easier ? 'border-akzent bg-akzent/15 text-akzent' : 'border-rand bg-hoch text-gedimmt'}`}
                          >
                            {easier ? 'Leichtere Variante gewählt' : 'Leichtere Variante'}
                          </button>
                          {easier && <p className="mt-1 text-xs text-schrift">{ex.flex.easier}</p>}
                        </div>
                      )}
                      {!isSkipped && !editing && !ex.flex && !session.isDeload && isPlateau(exerciseHistory(earlier, p.exerciseId)) && (
                        <p className="mt-1 text-xs text-gelb">{PLATEAU_TEXT}</p>
                      )}
                    </div>
                    <InfoButton exercise={ex} className="-mr-2 -mt-1" />
                    <button
                      type="button"
                      aria-label={`Aktionen für ${ex.name}`}
                      aria-expanded={menuFor === p.exerciseId}
                      onClick={() => setMenuFor(menuFor === p.exerciseId ? null : p.exerciseId)}
                      className="-mr-1 -mt-1 flex h-10 w-10 shrink-0 items-center justify-center text-gedimmt"
                    >
                      <MoreVertical size={18} aria-hidden />
                    </button>
                  </div>

                  {menuFor === p.exerciseId && (
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        className="taste"
                        onClick={() => {
                          void skipExercise(db, session.id, p.exerciseId, !isSkipped)
                          setMenuFor(null)
                        }}
                      >
                        {isSkipped ? 'Doch machen' : 'Überspringen'}
                      </button>
                      <button
                        type="button"
                        className="taste"
                        disabled={today.length > 0}
                        onClick={() => {
                          setReplaceFor(p.exerciseId)
                          setMenuFor(null)
                        }}
                      >
                        Ersetzen
                      </button>
                      {today.length > 0 && <p className="col-span-2 text-xs text-gedimmt">Ersetzen geht nur, solange noch kein Satz geloggt ist.</p>}
                      {!ex.flex && (
                        <button type="button" className="taste col-span-2" aria-pressed={ex.isStaple} onClick={() => void setFavorite(db, p.exerciseId, !ex.isStaple)}>
                          <Star size={16} className={ex.isStaple ? 'fill-akzent text-akzent' : ''} aria-hidden /> {ex.isStaple ? 'Favorit entfernen' : 'Als Favorit markieren'}
                        </button>
                      )}
                      {!ex.flex &&
                        (muteState(p.exerciseId, settings?.exerciseMutes, new Date()) ? (
                          <button type="button" className="taste col-span-2" onClick={() => void setExerciseMute(db, p.exerciseId, undefined)}>
                            Wieder vorschlagen
                          </button>
                        ) : (
                          <>
                            <button type="button" className="taste" onClick={() => void setExerciseMute(db, p.exerciseId, muteUntil(new Date()))}>
                              Vorerst nicht vorschlagen
                            </button>
                            <button type="button" className="taste" onClick={() => void setExerciseMute(db, p.exerciseId, MUTE_ALWAYS)}>
                              Nie mehr vorschlagen
                            </button>
                          </>
                        ))}
                      {!ex.flex && (
                        <p className="col-span-2 text-xs text-gedimmt">
                          {(() => {
                            const state = muteState(p.exerciseId, settings?.exerciseMutes, new Date())
                            if (state === 'immer') return 'Abgewählt: Die App schlägt diese Übung nicht mehr vor. Dieses Training bleibt, wie es ist.'
                            if (state) return `Abgewählt bis ${state.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}. Dieses Training bleibt, wie es ist.`
                            return `„Vorerst" heißt ${MUTE_WEEKS} Wochen. Die Übung kommt dann in keinem vorgeschlagenen Workout mehr vor; von Hand kannst du sie weiter wählen.`
                          })()}
                        </p>
                      )}
                      {ex.flex && (
                        <button
                          type="button"
                          className="taste col-span-2 text-gelb"
                          onClick={() => {
                            void skipExercise(db, session.id, p.exerciseId, true)
                            void toggleFlexLock(db, 'exercises', p.exerciseId, true)
                            setMenuFor(null)
                          }}
                        >
                          Beschwerden: abbrechen und Übung sperren
                        </button>
                      )}
                    </div>
                  )}

                  {!isSkipped && (
                    <div className="mt-3 space-y-2">
                      <div className="flex items-center gap-1 text-[11px] uppercase tracking-wider text-gedimmt">
                        <span className="w-4" />
                        {!ex.flex && <span className="flex-[1.4] text-center">{weightLabel(ex)}</span>}
                        <span className="flex-1 text-center">{ex.unit === 'seconds' ? 'Sek.' : 'Wdh'}{ex.flex?.sides ? ' je Seite' : ''}</span>
                        <span className="w-12" />
                      </div>
                      {Array.from({ length: rows }, (_, k) => k + 1).map((setNumber) => {
                        const logId = setLogId(session.id, p.exerciseId, setNumber)
                        const logged = logById.get(logId)
                        // nur der nächste offene Satz der Übung ist gefüllt, die späteren bleiben ruhig
                        let next = 1
                        while (next <= rows && logById.has(setLogId(session.id, p.exerciseId, next))) next++
                        const key = `${p.exerciseId}:${setNumber}`
                        const filled = prefill(p, session.isDeload ? last.map((l) => ({ ...l, weightKg: deloadWeight(l.weightKg, deloadMode, weightStep(ex)) })) : last, today, setNumber)
                        // Flexibility: ein früh gestoppter Satz drückt die Vorgabe der nächsten nicht unter das Minimum der Übung
                        const values = drafts[key] ?? (ex.flex ? { ...filled, reps: Math.max(p.repMin, filled.reps) } : filled)
                        const change = (patch: Partial<SetValues>) => setDrafts((d) => ({ ...d, [key]: { ...values, ...patch } }))
                        return (
                          <div key={setNumber}>
                            <div className="flex items-center gap-1">
                              <span className="w-4 text-center text-sm font-semibold text-gedimmt">{setNumber}</span>
                              {logged ? (
                                <button
                                  type="button"
                                  aria-label={`${ex.name} Satz ${setNumber}: ${ex.flex ? 'Intensität' : 'RIR'} eintragen`}
                                  aria-expanded={lastLog?.id === logged.id || rirFor === logged.id}
                                  onClick={() => setRirFor(rirFor === logged.id ? null : logged.id)}
                                  className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-gruen/10 text-lg font-semibold tabular-nums text-gruen active:opacity-70"
                                >
                                  {logged.weightKg > 0 && <span>{formatKg(logged.weightKg)} kg ×</span>}
                                  <span>
                                    {logged.reps}
                                    {ex.unit === 'seconds' ? ' Sek.' : logged.weightKg > 0 ? '' : ' Wdh'}
                                  </span>
                                  {!ex.flex && <span className="text-xs font-normal">RIR {logged.rir === undefined ? '?' : logged.rir === 3 ? '3+' : logged.rir}</span>}
                                  {ex.flex && logged.feel && <span className="text-xs font-normal">{FEEL_LABEL[logged.feel]}</span>}
                                </button>
                              ) : (
                                <>
                                  {!ex.flex && <Stepper grow="flex-[1.4]" value={values.weightKg} step={weightStep(ex)} label={`${ex.name} Satz ${setNumber} Gewicht`} onChange={(weightKg) => change({ weightKg })} />}
                                  <Stepper
                                    value={values.reps}
                                    step={ex.unit === 'seconds' ? 5 : 1}
                                    label={`${ex.name} Satz ${setNumber} ${ex.unit === 'seconds' ? 'Sekunden' : 'Wiederholungen'}`}
                                    onChange={(reps) => change({ reps: Math.round(reps) })}
                                  />
                                </>
                              )}
                              <button
                                type="button"
                                aria-label={`${ex.name} Satz ${setNumber} ${logged ? 'zurücknehmen' : 'fertig'}`}
                                aria-pressed={Boolean(logged)}
                                onClick={() => void toggleSet(block, p, setNumber, values)}
                                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${logged ? 'bg-gruen text-grund' : setNumber === next ? 'bg-akzent text-grund' : 'border border-rand bg-hoch text-gedimmt'} active:opacity-70`}
                              >
                                <Check size={22} strokeWidth={3} aria-hidden />
                              </button>
                            </div>
                            {!logged && !editing && ex.unit === 'seconds' && setNumber === next && clock?.kind !== 'set' && (
                              <button
                                type="button"
                                onClick={() =>
                                  startClock(
                                    ex.flex
                                      ? { kind: 'set', block, p, setNumber, values, target: values.reps, countdown: true, label: ex.flex.sides ? `Links · ${ex.name}` : ex.name, ...(ex.flex.sides ? { side: 1 as const } : {}) }
                                      : { kind: 'set', block, p, setNumber, values, target: values.reps, label: ex.name },
                                  )
                                }
                                className="ml-5 mt-1.5 inline-flex min-h-10 items-center gap-1.5 rounded-full border border-rand bg-hoch px-3 text-sm font-semibold text-akzent active:opacity-70"
                              >
                                <Timer size={16} aria-hidden /> Stoppuhr starten
                              </button>
                            )}
                            {logged && ex.flex && (lastLog?.id === logged.id || rirFor === logged.id) && (
                              <div id={`rir-${logged.id}`} className="ml-5 mt-1.5 flex scroll-mb-3 items-center gap-1.5" role="group" aria-label="Wie intensiv war der Satz?">
                                <span className="text-xs text-gedimmt">{ex.primaryMuscles.length > 0 ? 'Anstrengung' : 'Dehnung'}</span>
                                {settings?.simpleView === true && <TermInfo term="flexIntensitaet" className="-mx-1.5" />}
                                {FEEL_CHOICES.map((f) => (
                                  <button
                                    key={f}
                                    type="button"
                                    aria-pressed={logged.feel === f}
                                    onClick={() => void setFeel(db, logged.id, logged.feel === f ? undefined : f)}
                                    className={`h-9 min-w-14 rounded-lg px-2 text-sm font-semibold ${logged.feel === f ? 'bg-akzent text-grund' : 'bg-hoch text-gedimmt'}`}
                                  >
                                    {FEEL_LABEL[f]}
                                  </button>
                                ))}
                              </div>
                            )}
                            {logged && !ex.flex && (lastLog?.id === logged.id || rirFor === logged.id) && (
                              <div id={`rir-${logged.id}`} className="ml-5 mt-1.5 flex scroll-mb-3 items-center gap-1.5" role="group" aria-label="Wiederholungen in Reserve">
                                <span className="text-xs text-gedimmt">RIR</span>
                                {settings?.simpleView === true && <TermInfo term="rir" className="-mx-1.5" />}
                                {RIR_CHOICES.map((r) => (
                                  <button
                                    key={r}
                                    type="button"
                                    aria-pressed={logged.rir === r}
                                    onClick={() => void setRir(db, logged.id, logged.rir === r ? undefined : r)}
                                    className={`h-9 min-w-11 rounded-lg px-2 text-sm font-semibold ${logged.rir === r ? 'bg-akzent text-grund' : 'bg-hoch text-gedimmt'}`}
                                  >
                                    {r === 3 ? '3+' : r}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        )
                      })}
                      <button type="button" onClick={() => void addSet(db, session.id, p.exerciseId)} className="ml-5 inline-flex min-h-9 items-center gap-1 text-xs text-gedimmt">
                        <Plus size={14} aria-hidden /> Satz
                      </button>
                      {focusOn && ex.flex && askLock !== p.exerciseId && (
                        <button type="button" className="taste w-full text-gelb" onClick={() => setAskLock(p.exerciseId)}>
                          Beschwerden: abbrechen und Übung sperren
                        </button>
                      )}
                      {focusOn && ex.flex && askLock === p.exerciseId && (
                        <div className="space-y-2 rounded-2xl border border-gelb/50 p-3">
                          <p className="text-sm">Die Übung wird übersprungen und für künftige Workouts gesperrt. Unter „Sperren und Zubehör“ gibst du sie wieder frei.</p>
                          <div className="flex gap-2">
                            <button type="button" className="taste flex-1" onClick={() => setAskLock(null)}>
                              Doch nicht
                            </button>
                            <button
                              type="button"
                              className="taste-gefahr flex-1"
                              onClick={() => {
                                setAskLock(null)
                                void skipExercise(db, session.id, p.exerciseId, true)
                                void toggleFlexLock(db, 'exercises', p.exerciseId, true)
                              }}
                            >
                              Abbrechen und sperren
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </section>
              )
            })}
          </div>
        </div>
        )}
        </Fragment>
      ))}

      {session.plannedExercises.length === 0 && (
        <p className="karte p-4 text-sm text-gedimmt">Freies Workout: Füge deine erste Übung hinzu.</p>
      )}
      <button type="button" onClick={() => setAdding(true)} className="taste w-full">
        <Plus size={18} aria-hidden /> Übung hinzufügen
      </button>

      <label className="block space-y-1.5">
        <span className="ueberschrift">Notiz</span>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          onBlur={() => void saveNotes(db, session.id, notes)}
          rows={2}
          placeholder="Wie lief es?"
          className="feld py-3"
        />
      </label>

      {editing && (
        <button type="button" onClick={() => void done()} className="taste-akzent w-full text-base">
          Fertig
        </button>
      )}
      <div className={editing ? 'hidden' : 'space-y-2'}>
        <button type="button" onClick={() => void finish()} disabled={logs.length === 0} className="taste-akzent w-full text-base">
          {allDone ? 'Workout beenden' : 'Workout vorzeitig beenden'}
        </button>
        {confirmAbort ? (
          <div className="karte space-y-3 p-3">
            <p className="text-sm text-gedimmt">
              {logs.length === 0
                ? 'Das Workout wird verworfen.'
                : `Die ${logs.length} geloggten Sätze bleiben gespeichert und zählen weiter, das Workout gilt als abgebrochen.`}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => void abort()} className="taste-gefahr">
                Abbrechen
              </button>
              <button type="button" onClick={() => setConfirmAbort(false)} className="taste">
                Weiter trainieren
              </button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirmAbort(true)} className="taste w-full text-gedimmt">
            Workout abbrechen
          </button>
        )}
      </div>

      {rest !== null && (
        <RestTimer
          key={rest}
          endsAt={rest}
          notify={settings?.restNotify}
          onAdd={(s) => {
            const next = rest + s * 1000
            setRest(next)
            if (settings?.restSound !== false) scheduleBeep((next - Date.now()) / 1000)
          }}
          onClose={stopRest}
        />
      )}

      {clock && (
        <Stopwatch
          key={clock.startAt}
          label={clock.label}
          startAt={clock.startAt}
          target={clock.target}
          mode={clock.kind === 'set' && !clock.countdown ? 'hold' : 'countdown'}
          stacked={clock.kind === 'set' && clock.countdown}
          onDone={clockDone}
          onCancel={closeClock}
        />
      )}

      {adding && (
        <ReplaceSheet
          all={selectable ?? []}
          location={session.location}
          excludeIds={session.plannedExercises.map((p) => p.exerciseId)}
          onPick={(e) => {
            void addExercise(db, session.id, e)
            setAdding(false)
          }}
          onClose={() => setAdding(false)}
        />
      )}

      {replaceOriginal && (
        <ReplaceSheet
          original={replaceOriginal}
          all={selectable ?? []}
          location={session.location}
          excludeIds={session.plannedExercises.map((p) => p.exerciseId)}
          onPick={(e) => {
            void replaceExercise(db, session.id, replaceOriginal.id, e)
            setReplaceFor(null)
          }}
          onClose={() => setReplaceFor(null)}
        />
      )}
    </div>
  )
}
