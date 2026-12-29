import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowDown, ArrowLeft, ArrowUp, Plus, X } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useFlexExercises, useSettings } from '../../db/hooks.ts'
import { saveFlexWorkout } from '../../db/flexGoals.ts'
import { db } from '../../db/schema.ts'
import { PHASE_LABEL, defaultPhase, flexDose, flexMinutes, flexSeconds, sortByPhase } from '../../engine/flex.ts'
import { flexLocksOf, lockReason } from '../../engine/flexPlan.ts'
import { FLEX_PHASES, type FlexPhase, type TemplateExercise } from '../../types.ts'
import InfoButton from '../../ui/ExerciseInfo.tsx'
import Stepper from '../../ui/Stepper.tsx'

/** Editor für eigene Flexibility-Workouts: Übungen suchen und hinzufügen, Phase und Sätze wählen, sortieren, entfernen. */
export default function FlexEditorPage() {
  const { id } = useParams()
  const settings = useSettings()
  const all = useFlexExercises()
  const template = useLiveQuery(() => (id ? db.templates.get(id).then((t) => t ?? null) : null), [id])
  const [query, setQuery] = useState('')
  if (!all || template === undefined || !settings) return null
  if (!template || template.source !== 'user' || template.sport !== 'stretching') {
    return (
      <div className="space-y-4">
        <Link to="/dehnen" className="taste">
          <ArrowLeft size={18} aria-hidden /> Flexibility &amp; Mobility
        </Link>
        <p className="text-sm text-gedimmt">Dieses Workout lässt sich nicht bearbeiten. Mitgelieferte Workouts speicherst du zuerst als eigene Fassung.</p>
      </div>
    )
  }

  const byId = new Map(all.map((e) => [e.id, e]))
  const list = template.exercises
  const simple = settings.simpleView === true
  const locks = flexLocksOf(settings)
  const save = (exercises: TemplateExercise[]) => void saveFlexWorkout(db, template.id, { exercises: sortByPhase(exercises) })
  const patch = (exerciseId: string, change: Partial<TemplateExercise>) => save(list.map((te) => (te.exerciseId === exerciseId ? { ...te, ...change } : te)))
  // nach oben oder unten, aber nur innerhalb derselben Phase
  const move = (index: number, dir: -1 | 1) => {
    const other = index + dir
    if (other < 0 || other >= list.length || list[other].phase !== list[index].phase) return
    const next = [...list]
    ;[next[index], next[other]] = [next[other], next[index]]
    save(next)
  }
  const q = query.trim().toLowerCase()
  const used = new Set(list.map((te) => te.exerciseId))
  const found =
    q.length >= 2
      ? all
          .filter((e) => !used.has(e.id) && (e.name.toLowerCase().includes(q) || (e.flex?.nameEn ?? '').toLowerCase().includes(q)))
          .sort((a, b) => a.name.localeCompare(b.name, 'de'))
          .slice(0, 12)
      : []

  return (
    <div className="space-y-6">
      <div>
        <Link to={`/dehnen/workout/${template.id}`} className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-gedimmt">
          <ArrowLeft size={18} aria-hidden /> Zum Workout
        </Link>
        <h1 className="text-2xl font-bold">Workout bearbeiten</h1>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <span className="chip">ca. {flexMinutes(template, byId)} Min.</span>
          <span className="chip">{list.length} Übungen</span>
        </div>
      </div>

      <section className="karte space-y-3 p-4">
        <label className="block text-sm">
          <span className="text-gedimmt">Name</span>
          <input key={template.id} className="feld mt-1" defaultValue={template.name} maxLength={40} onBlur={(e) => void saveFlexWorkout(db, template.id, { name: e.target.value })} />
        </label>
        <label className="flex items-center justify-between gap-3 text-sm">
          Art
          <select className="feld w-56" value={template.flexKind ?? 'intensiv'} onChange={(e) => void saveFlexWorkout(db, template.id, { flexKind: e.target.value as 'intensiv' | 'aktiv' })}>
            <option value="aktiv">Aktive Flexibilität &amp; Compression</option>
            <option value="intensiv">Intensives Flexibilitätstraining</option>
          </select>
        </label>
      </section>

      <section className="space-y-2">
        <h2 className="ueberschrift">Übungen</h2>
        {list.length === 0 && <p className="karte p-4 text-sm text-gedimmt">Noch leer. Such unten nach Übungen und füg sie hinzu. Fang mit etwas zum Aufwärmen an.</p>}
        {list.length > 0 && list[0].phase !== 'warmup' && <p className="karte border-gelb/40 bg-gelb/10 p-3 text-sm">Es fehlt ein Warm-up. Dehne und belaste nur aufgewärmt.</p>}
        <ul className="space-y-2">
          {list.map((te, i) => {
            const ex = byId.get(te.exerciseId)
            if (!ex) return null
            const locked = lockReason(ex, locks)
            return (
              <li key={te.exerciseId} className="karte space-y-2 p-3">
                {simple && (i === 0 || list[i - 1].phase !== te.phase) && (
                  <div className="-mx-3 -mt-3 mb-1 flex items-baseline justify-between gap-3 rounded-t-3xl bg-hoch px-4 py-2">
                    <span className="font-semibold">{PHASE_LABEL[te.phase ?? 'aktiv']}</span>
                    <span className="text-xs tabular-nums text-gedimmt">
                      {list.filter((x) => x.phase === te.phase).length === 1 ? '1 Übung' : `${list.filter((x) => x.phase === te.phase).length} Übungen`} · ca.{' '}
                      {Math.round(flexSeconds(list.filter((x) => x.phase === te.phase), byId) / 60)} Min.
                    </span>
                  </div>
                )}
                <div className="flex items-start gap-1">
                  <div className="min-w-0 flex-1">
                    <div className="font-medium leading-snug">{ex.name}</div>
                    <div className="text-xs tabular-nums text-gedimmt">
                      {flexDose(te, ex)}
                      {locked ? ` · ${locked}` : ''}
                    </div>
                  </div>
                  <InfoButton exercise={ex} className="-my-1" />
                  {(
                    [
                      [ArrowUp, 'nach oben', -1, i === 0 || list[i - 1].phase !== te.phase],
                      [ArrowDown, 'nach unten', 1, i === list.length - 1 || list[i + 1].phase !== te.phase],
                    ] as const
                  ).map(([Icon, label, dir, disabled]) => (
                    <button key={label} type="button" aria-label={`${ex.name} ${label}`} disabled={disabled} onClick={() => move(i, dir)} className={`flex shrink-0 items-center justify-center rounded-lg text-gedimmt disabled:opacity-30 ${simple ? 'h-11 w-10' : 'h-10 w-9'}`}>
                      <Icon size={17} aria-hidden />
                    </button>
                  ))}
                  <button type="button" aria-label={`${ex.name} entfernen`} onClick={() => save(list.filter((x) => x.exerciseId !== te.exerciseId))} className="flex h-10 w-9 shrink-0 items-center justify-center text-gedimmt">
                    <X size={18} aria-hidden />
                  </button>
                </div>
                <div className="flex items-end gap-2">
                  <label className="min-w-0 flex-1 text-xs text-gedimmt">
                    Phase
                    <select className="feld mt-1" aria-label={`${ex.name} Phase`} value={te.phase ?? 'aktiv'} onChange={(e) => patch(te.exerciseId, { phase: e.target.value as FlexPhase })}>
                      {FLEX_PHASES.map((ph) => (
                        <option key={ph} value={ph}>
                          {PHASE_LABEL[ph]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="w-36 text-xs text-gedimmt">
                    Sätze
                    <div className="mt-1 flex">
                      <Stepper value={te.sets} step={1} label={`${ex.name} Sätze`} onChange={(v) => patch(te.exerciseId, { sets: Math.min(6, Math.max(1, Math.round(v))) })} />
                    </div>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="ueberschrift">Übung hinzufügen</h2>
        <input className="feld" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name der Übung, z. B. Spagat, Relevé, Pike" aria-label="Übung suchen" />
        {found.length > 0 && (
          <ul className="karte divide-y divide-rand">
            {found.map((e) => (
              <li key={e.id} className="flex items-center gap-1 py-1 pl-4 pr-1">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium leading-snug">{e.name}</div>
                  <div className="text-xs text-gedimmt">
                    {PHASE_LABEL[defaultPhase(e)]} · Technik {e.flex?.level} · Belastung {e.flex?.load}
                    {lockReason(e, locks) ? ` · ${lockReason(e, locks)}` : ''}
                  </div>
                </div>
                <InfoButton exercise={e} />
                <button
                  type="button"
                  aria-label={`${e.name} hinzufügen`}
                  onClick={() => {
                    setQuery('')
                    save([...list, { exerciseId: e.id, sets: defaultPhase(e) === 'warmup' || defaultPhase(e) === 'cooldown' ? 1 : 2, repMin: e.repMin, repMax: e.repMax, phase: defaultPhase(e) }])
                  }}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-hoch text-akzent active:opacity-70"
                >
                  <Plus size={18} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
        {q.length >= 2 && found.length === 0 && <p className="text-sm text-gedimmt">Keine weitere Übung gefunden.</p>}
        <p className="text-xs text-gedimmt">Die App sortiert nach Phasen: Warm-up zuerst, lange Dehnungen nach der Kraft, Cooldown zum Schluss. Innerhalb einer Phase bestimmst du die Reihenfolge.</p>
      </section>

      <Link to={`/dehnen/workout/${template.id}`} className="taste-akzent w-full">
        Fertig
      </Link>
    </div>
  )
}
