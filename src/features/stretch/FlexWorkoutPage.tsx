import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, ChevronDown, Play } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useExerciseMap, useSettings } from '../../db/hooks.ts'
import { db } from '../../db/schema.ts'
import { runningSession, startSession } from '../../db/sessions.ts'
import { PHASE_LABEL, flexDose, flexMinutes, flexSeconds, groupByPhase } from '../../engine/flex.ts'
import { MUSCLE_SHORT } from '../../seed/exercises.ts'
import type { MuscleId } from '../../types.ts'
import InfoButton from '../../ui/ExerciseInfo.tsx'

/** Vorschau eines Flexibility-Workouts: Dauer, Phasen, Übungen. Gestartet läuft es im Trainingsplayer. */
export default function FlexWorkoutPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const exercises = useExerciseMap()
  const simple = useSettings()?.simpleView === true
  const template = useLiveQuery(() => (id ? db.templates.get(id).then((t) => t ?? null) : null), [id])
  const running = useLiveQuery(() => runningSession(db).then((s) => s ?? null), [])

  const groups = useMemo(() => (template ? groupByPhase(template.exercises) : []), [template])

  if (!exercises || template === undefined || running === undefined) return null
  if (!template || template.sport !== 'stretching') {
    return (
      <div className="space-y-4">
        <Link to="/dehnen" className="taste">
          <ArrowLeft size={18} aria-hidden /> Flexibility &amp; Mobility
        </Link>
        <p className="text-sm text-gedimmt">Dieses Workout gibt es nicht.</p>
      </div>
    )
  }

  const known = template.exercises.flatMap((te) => exercises.get(te.exerciseId) ?? [])
  const names = (list: MuscleId[]) => [...new Set(list)].map((m) => MUSCLE_SHORT[m]).join(', ')
  const stretched = names(known.flatMap((e) => e.flex?.stretched ?? []))
  const active = names(known.flatMap((e) => e.primaryMuscles))
  const hardest = Math.max(0, ...known.map((e) => e.flex?.level ?? 0))
  const load = Math.max(0, ...known.map((e) => e.flex?.load ?? 0))

  async function start() {
    const session = await startSession(db, template!, exercises!)
    navigate(`/training/${session.id}`, { replace: true })
  }

  return (
    <div className="space-y-6">
      <div>
        <Link to="/dehnen" className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-gedimmt">
          <ArrowLeft size={18} aria-hidden /> Flexibility &amp; Mobility
        </Link>
        <h1 className="text-2xl font-bold">{template.name}</h1>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <span className="chip">ca. {flexMinutes(template, exercises)} Min.</span>
          <span className="chip">{template.exercises.length} Übungen</span>
          {!simple && hardest > 0 && <span className="chip">Technik bis {hardest} von 5</span>}
          {!simple && load > 0 && <span className="chip">Belastung bis {load} von 5</span>}
        </div>
      </div>

      {simple && (
        <div className="karte text-sm">
          {template.note && <p className="px-4 pt-4">{template.note}</p>}
          <details>
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 font-semibold [&::-webkit-details-marker]:hidden">
              Details zum Workout
              <ChevronDown size={16} className="shrink-0 text-gedimmt" aria-hidden />
            </summary>
            <div className="space-y-2 px-4 pb-4 text-gedimmt">
              <p>
                Technik bis {hardest} von 5 · Belastung bis {load} von 5
              </p>
              {stretched && (
                <p>
                  <span className="font-semibold text-schrift">Gedehnt:</span> {stretched}
                </p>
              )}
              {active && (
                <p>
                  <span className="font-semibold text-schrift">Arbeiten aktiv mit:</span> {active}. Nur diese Übungen zählen als Sätze in dein Wochenvolumen.
                </p>
              )}
            </div>
          </details>
        </div>
      )}
      <div className={simple ? 'hidden' : 'karte space-y-2 p-4 text-sm'}>
        {template.note && <p>{template.note}</p>}
        {stretched && (
          <p className="text-gedimmt">
            <span className="font-semibold text-schrift">Gedehnt:</span> {stretched}
          </p>
        )}
        {active && (
          <p className="text-gedimmt">
            <span className="font-semibold text-schrift">Arbeiten aktiv mit:</span> {active}. Nur diese Übungen zählen als Sätze in dein Wochenvolumen.
          </p>
        )}
      </div>

      {groups.map((g, i) => (
        <section key={i} className="space-y-2">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="ueberschrift">{g.phase ? PHASE_LABEL[g.phase] : 'Übungen'}</h2>
            <span className="text-xs tabular-nums text-gedimmt">ca. {Math.max(1, Math.round(flexSeconds(g.items, exercises) / 60))} Min.</span>
          </div>
          <ul className="karte divide-y divide-rand">
            {g.items.map((te) => {
              const ex = exercises.get(te.exerciseId)
              if (!ex) return null
              return (
                <li key={te.exerciseId} className="flex items-center gap-2 py-2 pl-4 pr-1">
                  <div className="min-w-0 flex-1">
                    <div className="font-medium leading-snug">{ex.name}</div>
                    <div className="mt-0.5 text-xs tabular-nums text-gedimmt">{flexDose(te, ex)}</div>
                  </div>
                  <InfoButton exercise={ex} />
                </li>
              )
            })}
          </ul>
        </section>
      ))}

      <p className="text-xs text-gedimmt">
        Die Zeiten sind aus Sätzen, Haltezeiten, Seitenwechseln und Pausen gerechnet. Übungen, Reihenfolge und Zeiten sind nicht von einer Trainerin oder einem Trainer geprüft. Bei
        stechendem Schmerz, Taubheit oder Schwindel brichst du die Übung ab; kommen Beschwerden wieder, lass sie ärztlich abklären.
      </p>

      {running ? (
        <Link to={`/training/${running.id}`} className="taste w-full">
          Es läuft schon ein Training: dorthin wechseln
        </Link>
      ) : (
        <button type="button" onClick={() => void start()} className="taste-akzent w-full text-base">
          <Play size={18} aria-hidden /> Workout starten
        </button>
      )}
    </div>
  )
}
