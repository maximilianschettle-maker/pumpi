import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, ChevronDown, Minus, Play, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useExerciseMap, useSettings } from '../../db/hooks.ts'
import { db } from '../../db/schema.ts'
import { runningSession, startSession } from '../../db/sessions.ts'
import { deleteTemplate, saveFlexCopy } from '../../db/templates.ts'
import { PHASE_LABEL, adjustFlex, flexDose, flexMinutes, flexSeconds, groupByPhase, type FlexLength } from '../../engine/flex.ts'
import { EXPERIENCE_LABEL, EXPERIENCE_MAX_LEVEL, startLength } from '../../engine/flexGoals.ts'
import { applyLocks, flexLocksOf, tiredMuscles } from '../../engine/flexPlan.ts'
import TermInfo from '../../ui/Term.tsx'
import { useBlockedMuscles } from './useBlocked.ts'
import { MUSCLE_SHORT } from '../../seed/exercises.ts'
import type { MuscleId } from '../../types.ts'
import InfoButton from '../../ui/ExerciseInfo.tsx'
import { ChoiceCards } from '../../ui/simple.tsx'

const LENGTHS: { id: FlexLength; label: string }[] = [
  { id: 'kurz', label: 'Kurz' },
  { id: 'normal', label: 'Normal' },
  { id: 'lang', label: 'Lang' },
]

/** Vorschau eines Flexibility-Workouts: Dauer, Phasen, Übungen. Gestartet läuft es im Trainingsplayer. */
export default function FlexWorkoutPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const exercises = useExerciseMap()
  const settings = useSettings()
  const simple = settings?.simpleView === true
  const template = useLiveQuery(() => (id ? db.templates.get(id).then((t) => t ?? null) : null), [id])
  const running = useLiveQuery(() => runningSession(db).then((s) => s ?? null), [])

  // Anpassung nur für diese Einheit: Länge und weggelassene Übungen; die Vorlage bleibt, wie sie ist
  // ohne eigene Wahl richtet sich die Länge nach der Einstufung: nach einer Pause kurz
  const [chosen, setLength] = useState<FlexLength | null>(null)
  const length: FlexLength = chosen ?? startLength(settings?.flexLevel?.condition)
  const [omitted, setOmitted] = useState<ReadonlySet<string>>(new Set())
  // Name für „als eigenes Workout speichern"; null = Eingabe zu
  const [saveName, setSaveName] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  // einfache Ansicht: Phasen sind zugeklappte Karten; hier stehen die geöffneten
  const [openPhases, setOpenPhases] = useState<ReadonlySet<number>>(new Set())
  // alle Übungen mit den Sätzen der gewählten Länge (auch die weggelassenen, damit man sie zurückholen kann)
  // gesperrte Übungen sind schon ersetzt oder entfernt, bevor Länge und Weglassen greifen
  const unlocked = useMemo(() => (template && exercises ? applyLocks(template.exercises, exercises, flexLocksOf(settings)) : { list: [], changes: [] }), [template, exercises, settings])
  const sized = useMemo(() => adjustFlex(unlocked.list, length), [unlocked, length])
  const blocked = useBlockedMuscles()
  const planned = useMemo(() => sized.filter((te) => !omitted.has(te.exerciseId)), [sized, omitted])
  const groups = useMemo(() => groupByPhase(sized), [sized])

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
  const experience = settings?.flexLevel?.experience
  const tired = blocked ? tiredMuscles(planned, exercises, blocked) : []

  async function start() {
    const session = await startSession(db, { ...template!, exercises: planned }, exercises!)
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
          <span className="chip">ca. {flexMinutes({ exercises: planned }, exercises)} Min.</span>
          <span className="chip">{planned.length} Übungen</span>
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

      {experience && hardest > EXPERIENCE_MAX_LEVEL[experience] && (
        <p className="karte border-gelb/40 bg-gelb/10 p-4 text-sm">
          Anspruchsvoll für deine Einstufung ({EXPERIENCE_LABEL[experience]}): Die Technik geht bis {hardest} von 5. Nimm im Training die leichteren Varianten oder lass die schwersten Übungen weg.
        </p>
      )}

      {unlocked.changes.length > 0 && (
        <div className="karte space-y-1 p-4 text-sm">
          <div className="font-semibold">Für dich angepasst (Sperren, Zubehör)</div>
          <ul className="space-y-0.5 text-gedimmt">
            {unlocked.changes.map((c) => (
              <li key={c.from}>
                {exercises.get(c.from)?.name} ({c.reason}): {c.to ? `stattdessen ${exercises.get(c.to)?.name}` : 'entfällt'}
              </li>
            ))}
          </ul>
          <Link to="/dehnen/sperren" className="inline-block pt-1 text-xs underline">
            Sperren und Zubehör ansehen
          </Link>
        </div>
      )}

      {tired.length > 0 && (
        <p className="karte border-gelb/40 bg-gelb/10 p-4 text-sm">
          Noch nicht erholt: {tired.map((m) => MUSCLE_SHORT[m]).join(', ')}. Dieses Workout fordert diese Muskeln. Nimm heute die kurze Fassung, lass die Kraft-Übungen dafür weg oder mach
          leichtes Stretching.
        </p>
      )}

      <section className="space-y-2">
        <h2 className="ueberschrift">Heute anpassen</h2>
        {simple && (
          <ChoiceCards
            label="Länge des Workouts"
            value={length}
            onChange={setLength}
            options={LENGTHS.map((l) => ({
              value: l.id,
              label: l.label,
              big: String(flexMinutes({ exercises: adjustFlex(unlocked.list, l.id, omitted) }, exercises)),
              unit: 'Min.',
            }))}
          />
        )}
        <div className={simple ? 'hidden' : 'flex rounded-xl bg-hoch p-1'} role="group" aria-label="Länge des Workouts">
          {LENGTHS.map((l) => (
            <button
              key={l.id}
              type="button"
              aria-pressed={length === l.id}
              onClick={() => setLength(l.id)}
              className={`min-h-11 flex-1 rounded-lg text-sm font-semibold ${length === l.id ? 'bg-akzent text-grund' : 'text-gedimmt'}`}
            >
              {l.label}
              <span className="block text-[11px] font-normal tabular-nums">
                ca. {flexMinutes({ exercises: adjustFlex(unlocked.list, l.id, omitted) }, exercises)} Min.
              </span>
            </button>
          ))}
        </div>
        <p className="text-xs text-gedimmt">
          Gilt nur für diese Einheit. Einzelne Übungen lässt du mit dem Minus weg{simple ? '.' : '; kurz nimmt je Übung einen Satz weg, lang legt bei Kraft, aktiver Beweglichkeit und Dehnen einen dazu.'}
        </p>
      </section>

      {simple && groups.length > 1 && (
        <div className="flex items-center justify-between gap-3">
          <h2 className="ueberschrift">Ablauf</h2>
          <button
            type="button"
            className="min-h-11 px-1 text-sm text-akzent"
            onClick={() => setOpenPhases(openPhases.size === groups.length ? new Set() : new Set(groups.map((_, i) => i)))}
          >
            {openPhases.size === groups.length ? 'Alle schließen' : 'Alle öffnen'}
          </button>
        </div>
      )}
      {simple &&
        groups.map((g, i) => {
          const open = openPhases.has(i) || groups.length === 1
          const todo = g.items.filter((te) => !omitted.has(te.exerciseId))
          return (
            <section key={i} className={`karte overflow-hidden ${i > 0 || groups.length > 1 ? '!mt-2' : ''}`}>
              <button
                type="button"
                aria-expanded={open}
                onClick={() =>
                  setOpenPhases((old) => {
                    const next = new Set(old)
                    if (next.has(i)) next.delete(i)
                    else next.add(i)
                    return next
                  })
                }
                className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left active:opacity-70"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{g.phase ? PHASE_LABEL[g.phase] : 'Übungen'}</span>
                  <span className="mt-0.5 block text-sm tabular-nums text-gedimmt">
                    {todo.length === 1 ? '1 Übung' : `${todo.length} Übungen`} · ca. {Math.round(flexSeconds(todo, exercises) / 60)} Min.
                  </span>
                </span>
                <ChevronDown size={18} className={`shrink-0 text-gedimmt ${open ? 'rotate-180' : ''}`} aria-hidden />
              </button>
              {open && (
                <ul className="divide-y divide-white/10 border-t border-white/10">
            {g.items.map((te) => {
              const ex = exercises.get(te.exerciseId)
              if (!ex) return null
              const out = omitted.has(te.exerciseId)
              return (
                <li key={te.exerciseId} className="flex items-center gap-1 py-2 pl-4 pr-1">
                  <div className={`min-w-0 flex-1 ${out ? 'opacity-50' : ''}`}>
                    <div className={`font-medium leading-snug ${out ? 'line-through' : ''}`}>{ex.name}</div>
                    <div className="mt-0.5 text-xs tabular-nums text-gedimmt">{out ? 'heute weggelassen' : flexDose(te, ex)}</div>
                  </div>
                  <InfoButton exercise={ex} />
                  <button
                    type="button"
                    aria-label={out ? `${ex.name} doch machen` : `${ex.name} heute weglassen`}
                    aria-pressed={out}
                    onClick={() =>
                      setOmitted((old) => {
                        const next = new Set(old)
                        if (out) next.delete(te.exerciseId)
                        else next.add(te.exerciseId)
                        return next
                      })
                    }
                    className="flex h-11 w-11 shrink-0 items-center justify-center text-gedimmt active:opacity-70"
                  >
                    {out ? <Plus size={18} aria-hidden /> : <Minus size={18} aria-hidden />}
                  </button>
                </li>
              )
            })}
                </ul>
              )}
            </section>
          )
        })}
      {!simple &&
        groups.map((g, i) => (
        <section key={i} className="space-y-2">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="ueberschrift">{g.phase ? PHASE_LABEL[g.phase] : 'Übungen'}</h2>
            <span className="text-xs tabular-nums text-gedimmt">
              ca. {Math.round(flexSeconds(g.items.filter((te) => !omitted.has(te.exerciseId)), exercises) / 60)} Min.
            </span>
          </div>
          <ul className="karte divide-y divide-rand">
            {g.items.map((te) => {
              const ex = exercises.get(te.exerciseId)
              if (!ex) return null
              const out = omitted.has(te.exerciseId)
              return (
                <li key={te.exerciseId} className="flex items-center gap-1 py-2 pl-4 pr-1">
                  <div className={`min-w-0 flex-1 ${out ? 'opacity-50' : ''}`}>
                    <div className={`font-medium leading-snug ${out ? 'line-through' : ''}`}>{ex.name}</div>
                    <div className="mt-0.5 text-xs tabular-nums text-gedimmt">{out ? 'heute weggelassen' : flexDose(te, ex)}</div>
                  </div>
                  <InfoButton exercise={ex} />
                  <button
                    type="button"
                    aria-label={out ? `${ex.name} doch machen` : `${ex.name} heute weglassen`}
                    aria-pressed={out}
                    onClick={() =>
                      setOmitted((old) => {
                        const next = new Set(old)
                        if (out) next.delete(te.exerciseId)
                        else next.add(te.exerciseId)
                        return next
                      })
                    }
                    className="flex h-10 w-10 shrink-0 items-center justify-center text-gedimmt active:opacity-70"
                  >
                    {out ? <Plus size={18} aria-hidden /> : <Minus size={18} aria-hidden />}
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}

      <p className="text-xs text-gedimmt">
        {simple ? (
          <TermInfo term="flexZeiten" className="float-right -mr-2 -mt-2" />
        ) : (
          'Die Zeiten sind aus Sätzen, Haltezeiten, Seitenwechseln und Pausen gerechnet. Übungen, Reihenfolge und Zeiten sind nicht von einer Trainerin oder einem Trainer geprüft. '
        )}
        Bei stechendem Schmerz, Taubheit oder Schwindel brichst du die Übung ab; kommen Beschwerden wieder, lass sie ärztlich abklären.
      </p>

      {saveName === null ? (
        <button type="button" className="taste w-full" disabled={planned.length === 0} onClick={() => setSaveName(`${template.name} (eigene Fassung)`)}>
          So als eigenes Workout speichern
        </button>
      ) : (
        <div className="karte space-y-3 p-4">
          <label className="block text-sm">
            <span className="text-gedimmt">Name des eigenen Workouts</span>
            <input className="feld mt-1" value={saveName} maxLength={40} onChange={(e) => setSaveName(e.target.value)} />
          </label>
          <p className="text-xs text-gedimmt">Gespeichert wird die Fassung, die du oben eingestellt hast (Länge und weggelassene Übungen). Das Original bleibt.</p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              className="taste-akzent"
              onClick={async () => {
                const copy = await saveFlexCopy(db, template, saveName, planned)
                setSaveName(null)
                setLength('normal')
                setOmitted(new Set())
                navigate(`/dehnen/workout/${copy.id}`, { replace: true })
              }}
            >
              Speichern
            </button>
            <button type="button" className="taste" onClick={() => setSaveName(null)}>
              Abbrechen
            </button>
          </div>
        </div>
      )}

      {template.source === 'user' && (
        <Link to={`/dehnen/editor/${template.id}`} className="taste w-full">
          Übungen bearbeiten
        </Link>
      )}

      {template.source === 'user' &&
        (confirmDelete ? (
          <button
            type="button"
            className="taste-gefahr w-full"
            onClick={async () => {
              await deleteTemplate(db, template.id)
              navigate('/dehnen', { replace: true })
            }}
          >
            Eigenes Workout wirklich löschen
          </button>
        ) : (
          <button type="button" className="min-h-10 w-full text-sm text-gedimmt" onClick={() => setConfirmDelete(true)}>
            Eigenes Workout löschen
          </button>
        ))}

      {running ? (
        <Link to={`/training/${running.id}`} className="taste w-full">
          Es läuft schon ein Training: dorthin wechseln
        </Link>
      ) : (
        <button type="button" onClick={() => void start()} disabled={planned.length === 0} className="taste-akzent w-full text-base">
          <Play size={18} aria-hidden /> Workout starten
        </button>
      )}
    </div>
  )
}
