import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, Pause, Play, SkipForward } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useExerciseMap, useSettings } from '../../db/hooks.ts'
import { db } from '../../db/schema.ts'
import { CUSTOM_PREFIX, logStretch } from '../../db/stretch.ts'
import { SWITCH_SECONDS, expandRoutine, matchingRoutine, routineSeconds, scaleSteps, type StretchStep } from '../../engine/stretch.ts'
import { AFTER_WORKOUT_SECONDS, STRETCH_POSITIONS, STRETCH_POSITION_BY_ID, STRETCH_ROUTINES } from '../../sports/stretching.ts'
import type { MuscleId } from '../../types.ts'
import { beepDue, cancelBeep, scheduleBeep } from '../../ui/beep.ts'
import Stepper from '../../ui/Stepper.tsx'
import { useWakeLock } from '../../ui/useWakeLock.ts'
import { useSimple } from '../../ui/simple.tsx'

const AFTER = 'nach-'
const MAX_MINUTES = 90
const MINUTES_KEY = 'pumpi.dehnen.minuten.'

/** Zuletzt gewählte Dauer je Routine; die Runde nach dem Training teilt sich einen Eintrag. */
function storedMinutes(key: string): number | null {
  try {
    const v = Number(localStorage.getItem(MINUTES_KEY + key))
    return Number.isFinite(v) && v >= 1 && v <= MAX_MINUTES ? v : null
  } catch {
    return null
  }
}

interface Loaded {
  name: string
  steps: StretchStep[]
  back: string
  /** unter diesem Namen wird die gewählte Dauer gemerkt */
  key: string
}

/** Lädt die Routine: eine feste, oder eine zum Training passende (`nach-<Trainings-ID>`). */
function useRoutine(id: string): Loaded | null | undefined {
  const exercises = useExerciseMap()
  const settings = useSettings()
  const logs = useLiveQuery(() => (id.startsWith(AFTER) ? db.setLogs.where('sessionId').equals(id.slice(AFTER.length)).toArray() : []), [id])
  return useMemo(() => {
    if (id.startsWith(CUSTOM_PREFIX)) {
      if (!settings) return undefined
      const routine = settings.stretchRoutines?.find((r) => r.id === id)
      const steps = routine ? expandRoutine(routine.positions, STRETCH_POSITION_BY_ID) : []
      return routine && steps.length ? { name: routine.name, steps, back: '/dehnen', key: id } : null
    }
    if (!id.startsWith(AFTER)) {
      const routine = STRETCH_ROUTINES.find((r) => r.id === id)
      return routine ? { name: routine.name, steps: expandRoutine(routine.positions, STRETCH_POSITION_BY_ID), back: '/dehnen', key: id } : null
    }
    if (!exercises || !logs) return undefined
    // trainierte Hauptmuskeln, die mit den meisten Sätzen zuerst
    const sets = new Map<MuscleId, number>()
    for (const l of logs) for (const m of exercises.get(l.exerciseId)?.primaryMuscles ?? []) sets.set(m, (sets.get(m) ?? 0) + 1)
    const muscles = [...sets.entries()].sort((a, b) => b[1] - a[1]).map(([m]) => m)
    const steps = expandRoutine(matchingRoutine(muscles, STRETCH_POSITIONS, AFTER_WORKOUT_SECONDS), STRETCH_POSITION_BY_ID)
    return steps.length ? { name: 'Dehnen nach dem Training', steps, back: `/training/${id.slice(AFTER.length)}`, key: 'nach' } : null
  }, [id, exercises, logs, settings])
}

type Phase = 'switch' | 'hold'
interface Run {
  index: number
  phase: Phase
  /** Rest der Phase in Millisekunden */
  left: number
  paused: boolean
}

function Player({ routine }: { routine: Loaded }) {
  const simple = useSimple()
  const navigate = useNavigate()
  const standard = Math.ceil(routineSeconds(routine.steps) / 60)
  const [minutes, setMinutes] = useState(() => storedMinutes(routine.key) ?? standard)
  const steps = useMemo(() => (minutes === standard ? routine.steps : scaleSteps(routine.steps, minutes * 60)), [routine.steps, minutes, standard])
  const [run, setRun] = useState<Run | null>(null)
  // Zeitpunkt, an dem die laufende Phase endet: die Anzeige rechnet daraus, nicht aus gezählten Ticks
  const endsAt = useRef(0)
  const startedAt = useRef<Date | null>(null)
  const held = useRef<number[]>(steps.map(() => 0))
  const saving = useRef(false)
  useWakeLock(!!run && !run.paused)
  useEffect(() => cancelBeep, [])

  function begin(index: number, phase: Phase) {
    const seconds = phase === 'switch' ? SWITCH_SECONDS : steps[index].seconds
    endsAt.current = Date.now() + seconds * 1000
    scheduleBeep(seconds)
    setRun({ index, phase, left: seconds * 1000, paused: false })
  }

  async function finish(current: Run | null) {
    if (saving.current) return
    saving.current = true
    cancelBeep()
    // die angefangene Position zählt mit der bis jetzt gehaltenen Zeit
    if (current?.phase === 'hold') held.current[current.index] = Math.round(steps[current.index].seconds - current.left / 1000)
    const byPosition = new Map<string, number>()
    steps.forEach((s, i) => byPosition.set(s.positionId, (byPosition.get(s.positionId) ?? 0) + held.current[i]))
    const session = await logStretch(db, {
      name: `Stretching: ${routine.name}`,
      start: startedAt.current ?? new Date(),
      end: new Date(),
      held: [...byPosition.entries()].map(([positionId, seconds]) => ({ positionId, seconds })),
    })
    navigate(session ? `/training/${session.id}` : routine.back, { replace: true })
  }

  function advance(current: Run, completed: boolean) {
    // von selbst abgelaufen: der Ton dazu klingt aus, bevor die nächste Phase ihren eigenen plant
    if (completed) beepDue()
    if (current.phase === 'switch') {
      // Überspringen in der Wechselzeit lässt die Position aus
      if (completed) return begin(current.index, 'hold')
    } else {
      held.current[current.index] = completed ? steps[current.index].seconds : Math.round(steps[current.index].seconds - current.left / 1000)
    }
    if (current.index + 1 < steps.length) begin(current.index + 1, 'switch')
    else void finish(null)
  }

  const running = !!run && !run.paused
  useEffect(() => {
    if (!running) return
    const tick = setInterval(() => {
      const left = Math.max(0, endsAt.current - Date.now())
      setRun((r) => (r && !r.paused ? { ...r, left } : r))
    }, 200)
    return () => clearInterval(tick)
  }, [running])

  // Phase abgelaufen: weiter zur nächsten
  const expired = !!run && !run.paused && run.left <= 0
  const advanceRef = useRef(advance)
  useEffect(() => {
    advanceRef.current = advance
  })
  useEffect(() => {
    if (expired && run) advanceRef.current(run, true)
    // nur beim Ablauf auslösen, nicht bei jedem Tick
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expired])

  function togglePause() {
    if (!run) return
    if (run.paused) {
      endsAt.current = Date.now() + run.left
      scheduleBeep(run.left / 1000)
      setRun({ ...run, paused: false })
    } else {
      cancelBeep()
      setRun({ ...run, left: Math.max(0, endsAt.current - Date.now()), paused: true })
    }
  }

  function chooseMinutes(value: number) {
    const m = Math.min(MAX_MINUTES, Math.max(1, Math.round(value)))
    setMinutes(m)
    try {
      if (m === standard) localStorage.removeItem(MINUTES_KEY + routine.key)
      else localStorage.setItem(MINUTES_KEY + routine.key, String(m))
    } catch {
      // ohne Speicher gilt die Wahl nur für diese Runde
    }
  }

  if (!run) {
    const actual = Math.ceil(routineSeconds(steps) / 60)
    return (
      <div className="space-y-5">
        <div>
          <Link to={routine.back} className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-gedimmt">
            <ArrowLeft size={18} aria-hidden /> Zurück
          </Link>
          <h1 className="text-2xl font-bold">{routine.name}</h1>
          <p className="mt-1 text-sm text-gedimmt">
            {SWITCH_SECONDS} Sek. zum Umsetzen vor jeder Position · ein Ton zeigt den Wechsel an
          </p>
        </div>
        <div className="karte space-y-2 p-4">
          <div className="flex items-center justify-between gap-3">
            <span className="font-medium">Dauer in Minuten</span>
            <div className="flex w-40">
              <Stepper value={minutes} step={1} label="Dauer in Minuten" onChange={chooseMinutes} />
            </div>
          </div>
          <p className="text-xs text-gedimmt">
            {actual !== minutes ? `Kürzer als ${actual} Min. geht nicht: jede Position wird mindestens 10 Sek. gehalten. ` : 'Die Haltezeiten passen sich an. '}
            {minutes !== standard && (
              <button type="button" className="underline" onClick={() => chooseMinutes(standard)}>
                Zurück auf {standard} Min.
              </button>
            )}
          </p>
        </div>
        <ul className="karte divide-y divide-rand">
          {steps
            .filter((s) => s.side !== 'rechts')
            .map((s) => (
              <li key={s.positionId} className="px-4 py-3">
                <div className="flex justify-between gap-3">
                  <span className="font-medium">{s.name}</span>
                  <span className="shrink-0 text-sm tabular-nums text-gedimmt">{s.side ? `2 × ${s.seconds}` : s.seconds} Sek.</span>
                </div>
                <div className="mt-0.5 text-xs text-gedimmt">{s.hint}</div>
              </li>
            ))}
        </ul>
        <button
          type="button"
          className="taste-akzent w-full"
          onClick={() => {
            startedAt.current = new Date()
            begin(0, 'switch')
          }}
        >
          <Play size={18} aria-hidden /> Start
        </button>
        <p className="text-xs text-gedimmt">Dehne nur bis zu einem deutlichen Ziehen, nie in den Schmerz. Ruhig weiteratmen.</p>
      </div>
    )
  }

  const step = steps[run.index]
  const next = steps[run.index + 1]
  const seconds = Math.ceil(run.left / 1000)
  const total = run.phase === 'switch' ? SWITCH_SECONDS : step.seconds
  return (
    <div className="flex min-h-full flex-col gap-5">
      <div className="flex items-center justify-between gap-3 text-sm text-gedimmt">
        <span className="min-w-0 truncate">{routine.name}</span>
        <span className="shrink-0 tabular-nums">
          {run.index + 1} / {steps.length}
        </span>
      </div>
      <div className="karte flex-1 space-y-4 p-5 text-center">
        <div className={simple ? 'text-sm font-semibold text-gedimmt' : 'text-xs uppercase tracking-wide text-gedimmt'}>{run.paused ? 'Pause' : run.phase === 'switch' ? 'Gleich' : 'Halten'}</div>
        <h1 className="text-2xl font-bold">{step.name}</h1>
        {step.side && <div className="text-lg font-semibold text-akzent">{step.side}</div>}
        <div className={`text-7xl font-bold tabular-nums ${run.phase === 'switch' ? 'text-gedimmt' : ''}`}>{seconds}</div>
        <div className="h-2 overflow-hidden rounded-full bg-hoch">
          <div
            className={`h-full rounded-full ${run.phase === 'switch' ? 'bg-gedimmt' : 'bg-akzent'}`}
            style={{ width: `${Math.min(100, 100 - (run.left / (total * 1000)) * 100)}%` }}
          />
        </div>
        <p className="text-sm text-gedimmt">{step.hint}</p>
      </div>
      {simple ? (
        <div className="karte flex min-h-12 items-center justify-between gap-3 px-4 py-2 text-sm">
          <span className="shrink-0 text-gedimmt">Danach</span>
          <span className="min-w-0 text-right font-medium">{next ? `${next.name}${next.side ? ` (${next.side})` : ''}` : 'Letzte Position'}</span>
        </div>
      ) : (
        <div className="text-center text-sm text-gedimmt">{next ? `Danach: ${next.name}${next.side ? ` (${next.side})` : ''}` : 'Letzte Position'}</div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="taste-akzent" onClick={togglePause}>
          {run.paused ? <Play size={18} aria-hidden /> : <Pause size={18} aria-hidden />} {run.paused ? 'Weiter' : 'Pause'}
        </button>
        <button type="button" className="taste" onClick={() => advance(run, false)}>
          <SkipForward size={18} aria-hidden /> Überspringen
        </button>
      </div>
      <button type="button" className="taste w-full text-gedimmt" onClick={() => void finish(run)}>
        Beenden und speichern
      </button>
    </div>
  )
}

export default function StretchPlayerPage() {
  const { id = '' } = useParams()
  const routine = useRoutine(id)
  if (routine === undefined) return null
  if (routine === null) {
    return (
      <div className="space-y-3">
        <p className="karte p-4 text-sm text-gedimmt">Dazu gibt es keine Dehn-Runde.</p>
        <Link to="/dehnen" className="taste w-full">
          Zu den Routinen
        </Link>
      </div>
    )
  }
  return <Player key={id} routine={routine} />
}
