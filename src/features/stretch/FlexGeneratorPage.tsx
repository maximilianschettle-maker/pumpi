import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, Play } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useExerciseMap, useSettings } from '../../db/hooks.ts'
import { db } from '../../db/schema.ts'
import { runningSession, startSession } from '../../db/sessions.ts'
import { saveFlexCopy } from '../../db/templates.ts'
import { PHASE_LABEL, flexDose, flexMinutes, groupByPhase } from '../../engine/flex.ts'
import { EXPERIENCE_MAX_LEVEL } from '../../engine/flexGoals.ts'
import { flexLocksOf, generateFlex } from '../../engine/flexPlan.ts'
import { FLEX_GOAL_BY_ID } from '../../sports/goals.ts'
import type { WorkoutTemplate } from '../../types.ts'
import InfoButton from '../../ui/ExerciseInfo.tsx'
import { useBlockedMuscles } from './useBlocked.ts'
import { ChoiceCards, FocusCard } from '../../ui/simple.tsx'

const MINUTES = [15, 20, 30, 45, 60]

/** Stellt ein Flexibility-Workout nach Schwerpunkten, Zeit, Einstufung, Sperren und Erholung zusammen. */
export default function FlexGeneratorPage() {
  const navigate = useNavigate()
  const settings = useSettings()
  const exercises = useExerciseMap()
  const blocked = useBlockedMuscles()
  // nur die mitgelieferten Workouts: aus ihnen stammen Übungen, Phasen und Satzzahlen
  const templates = useLiveQuery(async () => (await db.templates.toArray()).filter((t) => t.sport === 'stretching' && t.source === 'seed'), [])
  const running = useLiveQuery(() => runningSession(db).then((s) => s ?? null), [])
  const [minutes, setMinutes] = useState(30)
  // gewählte Schwerpunkte; null = alle eigenen Ziele
  const [picked, setPicked] = useState<string[] | null>(null)

  const mine = useMemo(() => (settings?.flexGoals ?? []).flatMap((g) => FLEX_GOAL_BY_ID.get(g) ?? []), [settings])
  const goals = useMemo(() => (picked ? mine.filter((g) => picked.includes(g.id)) : mine), [mine, picked])
  const experience = settings?.flexLevel?.experience
  const result = useMemo(
    () =>
      exercises && templates && blocked
        ? generateFlex({ minutes, goals, templates, exercises, locks: flexLocksOf(settings), maxLevel: experience ? EXPERIENCE_MAX_LEVEL[experience] : undefined, blocked })
        : undefined,
    [minutes, goals, templates, exercises, blocked, settings, experience],
  )
  if (!settings || !exercises || !result || running === undefined) return null

  const name = goals.length > 0 ? `Für ${goals.map((g) => g.name).join(', ')}`.slice(0, 40) : 'Mein Flexibility-Workout'
  const template: WorkoutTemplate = {
    id: 'flex-generiert',
    name,
    location: 'home',
    isStandard: false,
    preference: 'neutral',
    source: 'generated',
    sport: 'stretching',
    flexKind: 'aktiv',
    exercises: result.exercises,
  }
  const empty = result.exercises.length === 0
  const simple = settings.simpleView === true

  return (
    <div className="space-y-6">
      <div>
        <Link to="/dehnen" className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-gedimmt">
          <ArrowLeft size={18} aria-hidden /> Flexibility &amp; Mobility
        </Link>
        <h1 className="text-2xl font-bold">Workout zusammenstellen</h1>
      </div>

      <section className="space-y-2">
        <h2 className="ueberschrift">{simple ? 'Wie viel Zeit hast du?' : 'Zeit'}</h2>
        {simple && <ChoiceCards label="Dauer in Minuten" value={minutes} onChange={setMinutes} options={MINUTES.map((m) => ({ value: m, label: '', big: String(m), unit: 'Min.' }))} />}
        <div className={simple ? 'hidden' : 'flex rounded-xl bg-hoch p-1'} role="group" aria-label="Dauer in Minuten">
          {MINUTES.map((m) => (
            <button key={m} type="button" aria-pressed={minutes === m} onClick={() => setMinutes(m)} className={`min-h-10 flex-1 rounded-lg text-sm font-semibold tabular-nums ${minutes === m ? 'bg-akzent text-grund' : 'text-gedimmt'}`}>
              {m}
            </button>
          ))}
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="ueberschrift">{simple ? 'Was möchtest du verbessern?' : 'Schwerpunkte'}</h2>
        {mine.length === 0 ? (
          <p className="karte p-4 text-sm text-gedimmt">
            Du hast noch keine Ziele gewählt; das Workout wird allgemein gemischt.{' '}
            <Link to="/beweglichkeit" className="underline">
              Ziele wählen
            </Link>
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {mine.map((g) => {
              const on = goals.includes(g)
              return (
                <button
                  key={g.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setPicked(on ? goals.filter((x) => x !== g).map((x) => x.id) : [...goals.map((x) => x.id), g.id])}
                  className={`${simple ? 'min-h-11 px-4' : 'min-h-10 px-3'} rounded-full border text-sm font-semibold ${on ? 'border-akzent bg-akzent/15 text-akzent' : 'border-rand bg-hoch text-gedimmt'}`}
                >
                  {g.name}
                </button>
              )
            })}
          </div>
        )}
      </section>

      {result.notes.length > 0 && (
        <ul className="karte space-y-1 p-4 text-sm text-gedimmt">
          {result.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}

      {empty ? (
        <p className="karte border-gelb/40 bg-gelb/10 p-4 text-sm">Dafür bleibt nichts übrig. Nimm einen Schwerpunkt dazu oder gib eine Sperre wieder frei.</p>
      ) : (
        <>
          <div className={simple ? 'hidden' : 'flex flex-wrap gap-1.5'}>
            <span className="chip">ca. {flexMinutes(template, exercises)} Min.</span>
            <span className="chip">{result.exercises.length} Übungen</span>
          </div>
          {groupByPhase(result.exercises).map((g, i) => (
            <section key={i} className="space-y-2">
              <h2 className="ueberschrift">{g.phase ? PHASE_LABEL[g.phase] : 'Übungen'}</h2>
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
        </>
      )}

      <p className="text-xs text-gedimmt">
        Die Übungen stammen aus den Workouts deiner Schwerpunkte. Auswahl und Zeiten sind nicht von einer Trainerin oder einem Trainer geprüft. Bei stechendem Schmerz, Taubheit oder
        Schwindel brichst du die Übung ab.
      </p>

      {simple ? (
        <FocusCard label="Deine Auswahl" title={empty ? 'Noch kein Workout' : `ca. ${flexMinutes(template, exercises)} Min. · ${result.exercises.length} Übungen`} className="space-y-3">
          <p className="text-sm">
            {minutes} Min. gewünscht · {goals.length > 0 ? goals.map((g) => g.name).join(', ') : 'allgemein gemischt'}
          </p>
          {running ? (
            <Link to={`/training/${running.id}`} className="taste-dunkel w-full">
              Es läuft schon ein Training: dorthin wechseln
            </Link>
          ) : (
            <button
              type="button"
              className="taste-dunkel w-full"
              disabled={empty}
              onClick={async () => {
                const session = await startSession(db, template, exercises)
                navigate(`/training/${session.id}`)
              }}
            >
              <Play size={18} aria-hidden /> Workout starten
            </button>
          )}
          <button
            type="button"
            className="taste-fokus-neben w-full"
            disabled={empty}
            onClick={async () => {
              const copy = await saveFlexCopy(db, template, name, result.exercises)
              navigate(`/dehnen/workout/${copy.id}`)
            }}
          >
            Als eigenes Workout speichern
          </button>
        </FocusCard>
      ) : (
        <>
      <button
        type="button"
        className="taste w-full"
        disabled={empty}
        onClick={async () => {
          const copy = await saveFlexCopy(db, template, name, result.exercises)
          navigate(`/dehnen/workout/${copy.id}`)
        }}
      >
        Als eigenes Workout speichern
      </button>
      {running ? (
        <Link to={`/training/${running.id}`} className="taste w-full">
          Es läuft schon ein Training: dorthin wechseln
        </Link>
      ) : (
        <button
          type="button"
          className="taste-akzent w-full text-base"
          disabled={empty}
          onClick={async () => {
            const session = await startSession(db, template, exercises)
            navigate(`/training/${session.id}`)
          }}
        >
          <Play size={18} aria-hidden /> Workout starten
        </button>
      )}
        </>
      )}
    </div>
  )
}
