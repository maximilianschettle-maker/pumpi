import { fitTemplates } from '../../engine/fit.ts'
import AdaptedNote from '../../ui/AdaptedNote.tsx'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowDown, ArrowLeft, ArrowUp, Link2, Pencil, Play, Plus, SlidersHorizontal, Star } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useActiveExercises, useExerciseMap, useHistory, useNow, useSettings, useTargets } from '../../db/hooks.ts'
import { db } from '../../db/schema.ts'
import { backfillSession, startSession } from '../../db/sessions.ts'
import {
  addTemplateExercise,
  deleteTemplate,
  duplicateTemplate,
  patchTemplateExercise,
  removeTemplateExercise,
  renameTemplate,
  replaceTemplateExercise,
  setTemplateExercises,
  setTemplatePreference,
} from '../../db/templates.ts'
import { checkTemplate, moveExercise, toggleSuperset } from '../../engine/editor.ts'
import { estimateMinutes } from '../../engine/duration.ts'
import { blockedMuscles, lastLoads, type Blocked } from '../../engine/recovery.ts'
import { GOALS, repMismatches } from '../../engine/goals.ts'
import { sportBlocks } from '../../engine/sportLoad.ts'
import { groupBySuperset } from '../../engine/superset.ts'
import { dayKey, formatDayTime, windowStart } from '../../engine/time.ts'
import { loggedVolume, templateVolume } from '../../engine/volume.ts'
import { MUSCLE_SHORT } from '../../seed/exercises.ts'
import type { Exercise, Preference, TemplateExercise } from '../../types.ts'
import InfoButton from '../../ui/ExerciseInfo.tsx'
import ReplaceSheet from '../session/ReplaceSheet.tsx'
import Stepper from '../../ui/Stepper.tsx'
import { LOCATION_LABEL, PREFERENCE_LABEL, slotLabel } from '../../ui/labels.ts'
import VolumeBars from '../../ui/VolumeBars.tsx'
import PlanSliders from './PlanSliders.tsx'
import { SportStripe } from '../../ui/simple.tsx'

function repText(te: TemplateExercise, ex: Exercise): string {
  if (te.amrap) return `${te.sets}×max`
  return `${te.sets}×${te.repMin}–${te.repMax}${ex.unit === 'seconds' ? ' Sek.' : ''}`
}

export default function TemplatePage() {
  const { id } = useParams()
  const stored = useLiveQuery(() => (id ? db.templates.get(id) : undefined), [id])
  const allExercises = useLiveQuery(() => db.exercises.toArray(), [])
  const exercises = useExerciseMap()
  const selectable = useActiveExercises()
  const targets = useTargets()
  const settings = useSettings()
  const navigate = useNavigate()
  const now = useNow()
  const history = useHistory(now)
  const running = useLiveQuery(() => db.sessions.where('status').equals('running').first(), [])
  const [params] = useSearchParams()
  const [editing, setEditing] = useState(params.get('bearbeiten') === '1')
  const [confirmDelete, setConfirmDelete] = useState(false)
  // Regler je Muskelgruppe für dieses Workout
  const [sliders, setSliders] = useState(false)
  // Ansicht: ans Equipment zu Hause angepasst. Beim Bearbeiten: das gespeicherte Original.
  const template = useMemo(
    () => (stored && allExercises && !editing ? fitTemplates([stored], allExercises, settings)[0] : stored),
    [stored, allExercises, editing, settings],
  )
  // längster Termin der Standardwoche an diesem Ort: da soll das Workout hineinpassen
  const slotMinutes = useLiveQuery(async () => {
    const standard = (await db.availabilityTemplates.toArray()).find((a) => a.isDefault)
    return standard?.slots ?? []
  }, [])
  // Übung, die ersetzt wird; 'neu' = eine hinzufügen
  const [picking, setPicking] = useState<string | null>(null)
  // Datum eines vergessenen Trainings ('YYYY-MM-DD'); null = Eingabe zu
  const [backfillDay, setBackfillDay] = useState<string | null>(null)

  const volume = useMemo(
    () => (template && exercises && targets ? templateVolume([template], exercises, targets) : undefined),
    [template, exercises, targets],
  )

  // Stand der letzten 7 Tage und noch nicht erholte Muskeln, die dieses Workout belasten würde
  const current = useMemo(
    () => (exercises && targets && history ? loggedVolume(history.logs, exercises, targets, windowStart(now), now) : undefined),
    [exercises, targets, history, now],
  )
  const blocked = useMemo(() => {
    if (!template || !exercises || !history || !settings) return []
    const loads = lastLoads(history.logs, exercises, now)
    const blocks = sportBlocks(history.sessions, settings)
    const byMuscle = new Map<string, Blocked>()
    for (const te of template.exercises) {
      const ex = exercises.get(te.exerciseId)
      if (ex) for (const b of blockedMuscles(ex, loads, settings, now, blocks)) byMuscle.set(b.muscle, b)
    }
    return [...byMuscle.values()]
  }, [template, exercises, history, settings, now])

  const mismatches = useMemo(
    () => (template && exercises && targets ? repMismatches(template.exercises, exercises, targets) : []),
    [template, exercises, targets],
  )

  if (!exercises || !targets) return null
  if (!template || !volume) {
    return (
      <div className="space-y-4">
        <Link to="/plan" className="taste">
          <ArrowLeft size={18} /> Plan
        </Link>
        <p className="text-sm text-gedimmt">Diese Vorlage gibt es nicht.</p>
      </div>
    )
  }

  const blocks = groupBySuperset(template.exercises)
  const maxMinutes = Math.max(0, ...(slotMinutes ?? []).filter((s) => s.location === template.location).map((s) => s.maxMinutes)) || undefined
  const checks = editing ? checkTemplate(template.exercises, template.location, exercises, { maxMinutes, factor: settings?.durationFactor ?? 1 }) : []
  const setList = (list: TemplateExercise[]) => void setTemplateExercises(db, template.id, list)
  // Zeit für die Warnung der Regler: der Termin, an dem dieses Workout in der Standardwoche steht, sonst der längste am selben Ort
  const ownMinutes = Math.max(0, ...(slotMinutes ?? []).filter((s) => s.templateId === template.id).map((s) => s.maxMinutes)) || maxMinutes
  const sliderSlots = new Map<string, number>(ownMinutes ? [[template.id, ownMinutes]] : [])

  return (
    <div className="space-y-6">
      <div>
        <Link to="/plan" className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-gedimmt">
          <ArrowLeft size={18} aria-hidden /> Plan
        </Link>
        {settings?.simpleView === true ? (
          // einfache Ansicht: Farbstreifen der Sportart am Titel, lange Namen brechen um
          <div className="flex gap-3">
            <SportStripe sport={template.sport ?? 'kraft'} />
            <h1 className="min-w-0 break-words text-2xl font-bold">{template.name}</h1>
          </div>
        ) : (
          <h1 className="text-2xl font-bold">{template.name}</h1>
        )}
        <div className="mt-2 flex flex-wrap gap-1.5">
          <span className="chip">{LOCATION_LABEL[template.location]}</span>
          <span className="chip">ca. {estimateMinutes(template, exercises, settings?.durationFactor ?? 1)} Min.</span>
          {template.preferredSlot && <span className="chip">{slotLabel(template.preferredSlot)}</span>}
          {template.isStandard && <span className="chip">Standardplan</span>}
          <span className="chip">{PREFERENCE_LABEL[template.preference]}</span>
        </div>
        {template.note && <p className="mt-2 text-sm text-gedimmt">{template.note}</p>}
        {template.adapted && <AdaptedNote adapted={template.adapted} />}
      </div>

      {running ? (
        <Link to={`/training/${running.id}`} className="taste w-full">
          Es läuft schon ein Training: {running.templateName ?? 'Freies Workout'}
        </Link>
      ) : (
        <button
          type="button"
          className="taste-akzent w-full text-base"
          disabled={template.exercises.length === 0}
          onClick={async () => {
            const session = await startSession(db, template, exercises)
            navigate(`/training/${session.id}`)
          }}
        >
          <Play size={18} className="fill-grund" aria-hidden /> Workout starten
        </button>
      )}

      {!running && !editing && template.exercises.length > 0 && (
        <button type="button" className="taste -mt-3 w-full" onClick={() => navigate('/start', { state: { template } })}>
          Nur für heute anpassen
        </button>
      )}

      {backfillDay === null ? (
        <button type="button" className="-mt-3 min-h-10 w-full text-sm text-gedimmt" onClick={() => setBackfillDay(dayKey(now))}>
          Vergessen zu loggen? Training nachtragen
        </button>
      ) : (
        <div className="karte -mt-2 space-y-3 p-4">
          <p className="text-sm text-gedimmt">
            Wann hast du dieses Workout gemacht? Es zählt dann für Volumen, Erholung und Block. Gewichte und Wiederholungen werden vom
            letzten Mal übernommen und fließen nicht in die Progression ein.
          </p>
          <input type="date" aria-label="Tag des Trainings" className="feld" max={dayKey(now)} value={backfillDay} onChange={(e) => setBackfillDay(e.target.value || backfillDay)} />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              className="taste-akzent"
              disabled={backfillDay > dayKey(now)}
              onClick={async () => {
                const hour = template.preferredSlot?.daypart === 'evening' ? 19 : template.preferredSlot?.daypart === 'morning' ? 7 : 12
                const start = new Date(`${backfillDay}T${String(hour).padStart(2, '0')}:00:00`)
                // nie in der Zukunft: heute Abend geplant, aber jetzt ist erst Mittag
                const session = await backfillSession(db, template, exercises, start > now ? new Date(now.getTime() - 60 * 60_000) : start)
                navigate(`/training/${session.id}`)
              }}
            >
              Eintragen
            </button>
            <button type="button" className="taste" onClick={() => setBackfillDay(null)}>
              Abbrechen
            </button>
          </div>
        </div>
      )}

      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="ueberschrift">Übungen</h2>
          <button type="button" onClick={() => setEditing(!editing)} aria-pressed={editing} className="-mr-2 inline-flex min-h-11 items-center gap-1.5 px-2 text-sm text-akzent">
            <Pencil size={15} aria-hidden /> {editing ? 'Fertig' : 'Bearbeiten'}
          </button>
        </div>
        {editing && (
          <label className="block">
            <span className="sr-only">Name des Workouts</span>
            <input key={template.id} className="feld" defaultValue={template.name} maxLength={40} onBlur={(e) => void renameTemplate(db, template.id, e.target.value)} />
          </label>
        )}
        {editing && (
          <label className="karte flex items-center justify-between gap-3 px-4 py-2 text-sm">
            Wie gern machst du dieses Workout?
            <select
              className="feld w-32"
              value={template.preference}
              onChange={(e) => void setTemplatePreference(db, template.id, e.target.value as Preference)}
            >
              {(Object.keys(PREFERENCE_LABEL) as Preference[]).map((p) => (
                <option key={p} value={p}>
                  {PREFERENCE_LABEL[p]}
                </option>
              ))}
            </select>
          </label>
        )}
        {blocks.map((block, i) => (
          <div key={i} className={`karte overflow-hidden ${block.length > 1 ? 'border-l-4 border-l-akzent' : ''}`}>
            {block.length > 1 && (
              <div className="px-4 pt-2 text-[11px] font-semibold uppercase tracking-wider text-akzent">
                Supersatz {block[0].supersetGroup}
              </div>
            )}
            <ul className="divide-y divide-rand">
              {block.map((te, j) => {
                const ex = exercises.get(te.exerciseId)
                if (!ex) {
                  return (
                    <li key={j} className="px-4 py-3 text-sm text-rot">
                      Unbekannte Übung: {te.exerciseId}
                    </li>
                  )
                }
                if (editing) {
                  return (
                    <li key={j} className="space-y-2 px-4 py-3">
                      <div className="flex items-center gap-1">
                        <div className="min-w-0 flex-1 font-medium">{ex.name}</div>
                        {(
                          [
                            [ArrowUp, 'nach oben', () => setList(moveExercise(template.exercises, te.exerciseId, -1)), template.exercises[0] === te],
                            [ArrowDown, 'nach unten', () => setList(moveExercise(template.exercises, te.exerciseId, 1)), template.exercises[template.exercises.length - 1] === te],
                            [Link2, te.supersetGroup ? 'aus dem Supersatz lösen' : 'mit der nächsten Übung zum Supersatz verbinden', () => setList(toggleSuperset(template.exercises, te.exerciseId)), !te.supersetGroup && template.exercises[template.exercises.length - 1] === te],
                          ] as const
                        ).map(([Icon, label, onClick, disabled]) => (
                          <button
                            key={label}
                            type="button"
                            aria-label={`${ex.name} ${label}`}
                            disabled={disabled}
                            onClick={onClick}
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-hoch disabled:opacity-30 ${Icon === Link2 && te.supersetGroup ? 'text-akzent' : 'text-gedimmt'}`}
                          >
                            <Icon size={17} aria-hidden />
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-xs text-gedimmt">
                        {(
                          [
                            ['sets', 'Sätze'],
                            ['repMin', te.amrap ? '' : ex.unit === 'seconds' ? 'Sek. von' : 'Wdh von'],
                            ['repMax', te.amrap ? '' : ex.unit === 'seconds' ? 'Sek. bis' : 'Wdh bis'],
                          ] as const
                        ).map(([key, label]) =>
                          label ? (
                            <div key={key}>
                              <div className="mb-1">{label}</div>
                              <div className="flex">
                                <Stepper value={te[key]} step={1} label={`${ex.name} ${label}`} onChange={(v) => void patchTemplateExercise(db, template.id, te.exerciseId, { [key]: v })} />
                              </div>
                            </div>
                          ) : null,
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button type="button" className="taste" onClick={() => setPicking(te.exerciseId)}>
                          Ersetzen
                        </button>
                        <button
                          type="button"
                          className="taste text-gedimmt"
                          disabled={template.exercises.length <= 1}
                          onClick={() => void removeTemplateExercise(db, template.id, te.exerciseId)}
                        >
                          Entfernen
                        </button>
                      </div>
                    </li>
                  )
                }
                return (
                  <li key={j} className="flex items-start gap-3 py-3 pl-4 pr-1">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 font-medium">
                        {ex.name}
                        {ex.isStaple && <Star size={13} className="shrink-0 fill-akzent text-akzent" aria-label="Favorit" />}
                      </div>
                      <div className="mt-0.5 text-xs text-gedimmt">
                        <span className="text-schrift/80">{ex.primaryMuscles.map((m) => MUSCLE_SHORT[m]).join(', ')}</span>
                        {ex.secondaryMuscles.length > 0 && ` · ${ex.secondaryMuscles.map((m) => MUSCLE_SHORT[m]).join(', ')}`}
                      </div>
                    </div>
                    <span className="shrink-0 whitespace-nowrap pt-0.5 text-sm font-semibold tabular-nums">{repText(te, ex)}</span>
                    <InfoButton exercise={ex} className="-my-2" />
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
        {template.exercises.length === 0 && <p className="karte p-4 text-sm text-gedimmt">Noch leer. Füge die erste Übung hinzu.</p>}
        {editing ? (
          <>
            <button type="button" className="taste w-full" onClick={() => setPicking('neu')}>
              <Plus size={18} aria-hidden /> Übung hinzufügen
            </button>
            {checks.length > 0 && (
              <div className="karte divide-y divide-rand border-gelb/40">
                <div className="px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-gelb">Hinweise</div>
                {checks.map((c) => (
                  <div key={c.id} className="space-y-2 px-4 py-3 text-sm">
                    <p>{c.text}</p>
                    {c.fix && (
                      <button type="button" className="taste w-full text-left text-akzent" onClick={() => setList(c.fix!.apply())}>
                        {c.fix.label}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                className="taste"
                onClick={async () => {
                  const copy = await duplicateTemplate(db, template.id)
                  if (copy) navigate(`/vorlage/${copy.id}?bearbeiten=1`)
                }}
              >
                Duplizieren
              </button>
              {template.isStandard ? (
                <span className="flex items-center justify-center text-center text-xs text-gedimmt">Standardplan: nicht löschbar</span>
              ) : confirmDelete ? (
                <button
                  type="button"
                  className="taste-gefahr"
                  onClick={async () => {
                    await deleteTemplate(db, template.id)
                    navigate('/plan', { replace: true })
                  }}
                >
                  Wirklich löschen
                </button>
              ) : (
                <button type="button" className="taste text-gedimmt" onClick={() => setConfirmDelete(true)}>
                  Löschen
                </button>
              )}
            </div>
          </>
        ) : (
          <p className="flex items-center gap-1 text-xs text-gedimmt">
            <Star size={12} className="fill-akzent text-akzent" aria-hidden /> Favorit: wird bevorzugt vorgeschlagen
          </p>
        )}
        {picking && (
          <ReplaceSheet
            original={picking === 'neu' ? undefined : exercises.get(picking)}
            all={selectable ?? []}
            location={template.location}
            excludeIds={template.exercises.map((te) => te.exerciseId)}
            onPick={(e) => {
              void (picking === 'neu' ? addTemplateExercise(db, template.id, e) : replaceTemplateExercise(db, template.id, picking, e))
              setPicking(null)
            }}
            onClose={() => setPicking(null)}
          />
        )}
      </section>

      {settings && !editing && template.exercises.length > 0 && (
        <section className="space-y-3">
          <h2 className="ueberschrift">Sätze je Muskelgruppe</h2>
          {sliders ? (
            <div className="karte p-4">
              <PlanSliders scope="workout" standardIds={[template.id]} slotMinutes={sliderSlots} targets={targets} exercises={exercises} settings={settings} onClose={() => setSliders(false)} />
            </div>
          ) : (
            <button type="button" className="taste w-full" onClick={() => setSliders(true)}>
              <SlidersHorizontal size={16} aria-hidden /> Workout mit Reglern anpassen
            </button>
          )}
        </section>
      )}

      {mismatches.length > 0 && (
        <p className="karte p-4 text-sm text-gedimmt">
          Wiederholungen passen nicht zum Ziel:{' '}
          {mismatches.map((m) => `${exercises.get(m.exerciseId)?.name} (${GOALS[m.goal].label}: ${m.reps[0]}–${m.reps[1]} Wdh)`).join(', ')}.
        </p>
      )}

      {blocked.length > 0 && (
        <p className="karte border-gelb/40 bg-gelb/10 p-4 text-sm">
          Noch nicht erholt: {blocked.map((b) => `${MUSCLE_SHORT[b.muscle]} (ab ${formatDayTime(b.readyAt)})`).join(', ')}.
        </p>
      )}

      <section className="space-y-3">
        <h2 className="ueberschrift">Wochenvolumen mit diesem Workout</h2>
        <div className="karte p-4">
          <VolumeBars targets={targets} groups={current?.groups ?? {}} added={volume.groups} hideEmpty />
          <p className="mt-4 text-xs text-gedimmt">Stand der letzten 7 Tage, in Blau das, was dieses Workout dazubringt.</p>
        </div>
      </section>
    </div>
  )
}
