import AdaptedNote from '../../ui/AdaptedNote.tsx'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowDown, ArrowLeft, ArrowUp, Flame, Link2, Pencil, Play, Plus, RefreshCw, SlidersHorizontal, Star } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useActiveExercises, useExerciseMap, useHistory, useNow, useSettings, useTargets } from '../../db/hooks.ts'
import { db } from '../../db/schema.ts'
import { startSession } from '../../db/sessions.ts'
import { adjustSlot, renameSlot } from '../../db/week.ts'
import { addToDraft, patchDraft, removeFromDraft, replaceInDraft } from '../../engine/draft.ts'
import { estimateMinutes } from '../../engine/duration.ts'
import { moveExercise, toggleSuperset } from '../../engine/editor.ts'
import { groupBySuperset } from '../../engine/superset.ts'
import { windowStart } from '../../engine/time.ts'
import { DEFAULT_WARMUP_MINUTES, WARMUP_MINUTES, suggestWarmup, warmupMinutes } from '../../engine/warmup.ts'
import { loggedVolume, templateVolume } from '../../engine/volume.ts'
import { MUSCLE_SHORT } from '../../seed/exercises.ts'
import type { Exercise, TemplateExercise, WorkoutTemplate } from '../../types.ts'
import { LOCATION_LABEL } from '../../ui/labels.ts'
import Stepper from '../../ui/Stepper.tsx'
import VolumeBars from '../../ui/VolumeBars.tsx'
import InfoButton from '../../ui/ExerciseInfo.tsx'
import PlanSliders from '../plan/PlanSliders.tsx'
import { ChoiceCards, sportColor, useSimple } from '../../ui/simple.tsx'
import ReplaceSheet from './ReplaceSheet.tsx'

/** Was die Vorschau braucht. Wird beim Navigieren als Router-State mitgegeben. */
export interface PreviewState {
  template: WorkoutTemplate
  /** eigener Name aus dem Wochenplan */
  name?: string
  /** warum die App dieses Workout vorschlägt */
  reason?: string
  /** Namen der Übungen, die für die Zeit gestrichen wurden */
  trimmed?: string[]
  /** Termin im Wochenplan, zu dem das Workout gehört: Anpassungen werden dort gespeichert */
  slotId?: string
  /** Übungen vor einer gespeicherten Anpassung; fehlt: das Workout ist unverändert */
  original?: TemplateExercise[]
}

function repText(te: TemplateExercise, ex: Exercise): string {
  if (te.amrap) return `${te.sets}×max`
  return `${te.sets}×${te.repMin}–${te.repMax}${ex.unit === 'seconds' ? ' Sek.' : ''}`
}

/** Zwischenseite vor dem Training: ansehen, für dieses eine Mal anpassen, dann starten. */
export default function PreviewPage() {
  const state = useLocation().state as PreviewState | null
  if (!state?.template) return <Navigate to="/" replace />
  return <Preview initial={state} />
}

function Preview({ initial }: { initial: PreviewState }) {
  const { template } = initial
  const navigate = useNavigate()
  const exercises = useExerciseMap()
  const selectable = useActiveExercises()
  const targets = useTargets()
  const settings = useSettings()
  const simple = useSimple()
  const now = useNow()
  const history = useHistory(now)
  const running = useLiveQuery(() => db.sessions.where('status').equals('running').first(), [])
  const [name, setName] = useState(initial.name ?? template.name)
  const original = initial.original ?? template.exercises
  const [list, setListState] = useState<TemplateExercise[]>(template.exercises)
  const slotId = initial.slotId
  /** Jede Änderung landet sofort am Termin: Sie bleibt beim Verlassen der Seite und zählt in der Woche. */
  function setList(next: TemplateExercise[]) {
    setListState(next)
    if (slotId) void adjustSlot(db, slotId, template, original, next)
  }
  const [editing, setEditing] = useState(false)
  // Regler je Muskelgruppe, nur für dieses Training bzw. diesen Termin
  const [sliders, setSliders] = useState(false)
  const slot = useLiveQuery(() => (slotId ? db.slots.get(slotId) : undefined), [slotId])
  const draftTemplate = useMemo(() => ({ ...template, exercises: list }), [template, list])
  const sliderSlots = useMemo(() => new Map<string, number>(slot ? [[template.id, slot.maxMinutes]] : []), [slot, template.id])
  // Übung, die ersetzt wird; 'neu' = eine hinzufügen
  const [picking, setPicking] = useState<string | null>(null)
  // Warm-up: ohne eigene Wahl auf dieser Seite gilt, was beim letzten Mal eingestellt war
  const [warm, setWarm] = useState<{ on: boolean; minutes: number; variant: number } | undefined>()
  const warmOn = warm?.on ?? settings?.warmup?.on ?? false
  const warmFor = warm?.minutes ?? settings?.warmup?.minutes ?? DEFAULT_WARMUP_MINUTES
  const warmVariant = warm?.variant ?? 0
  const homeGear = settings?.homeGear
  // der Vorschlag folgt der Übungsliste: wer Übungen tauscht, bekommt das passende Warm-up
  const warmup = useMemo(
    () => (warmOn && exercises ? suggestWarmup({ list, exercises, location: template.location, homeGear, minutes: warmFor, variant: warmVariant }) : []),
    [warmOn, exercises, list, template.location, homeGear, warmFor, warmVariant],
  )
  function changeWarm(patch: Partial<{ on: boolean; minutes: number; variant: number }>) {
    const next = { on: warmOn, minutes: warmFor, variant: warmVariant, ...patch }
    setWarm(next)
    void db.settings.update('main', { warmup: { on: next.on, minutes: next.minutes } })
  }

  const current = useMemo(
    () => (exercises && targets && history ? loggedVolume(history.logs, exercises, targets, windowStart(now), now) : undefined),
    [exercises, targets, history, now],
  )
  const added = useMemo(() => (exercises && targets ? templateVolume([{ ...template, exercises: list }], exercises, targets) : undefined), [template, list, exercises, targets])

  if (!exercises || !targets) return null

  const blocks = groupBySuperset(list)
  const changed = list !== original
  const stored = template.source !== 'generated'

  async function start() {
    const session = await startSession(db, { ...template, name: name.trim() || template.name, exercises: list }, exercises!, new Date(), warmup)
    // die Vorschau verschwindet aus dem Verlauf: „Zurück" im Training führt nicht wieder hierher
    navigate(`/training/${session.id}`, { replace: true })
  }

  return (
    <div className="space-y-6">
      <div>
        <button type="button" onClick={() => navigate(-1)} className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-gedimmt">
          <ArrowLeft size={18} aria-hidden /> Zurück
        </button>
        <label className="block">
          {!simple && <span className="ueberschrift">Workout</span>}
          <input className={simple ? 'feld text-2xl font-semibold' : 'feld mt-1.5 text-lg font-bold'} value={name} maxLength={40} onChange={(e) => setName(e.target.value)}
            onBlur={() => slotId && void renameSlot(db, slotId, name.trim() === template.name ? '' : name)}
            aria-label="Name des Workouts"
          />
        </label>
        {simple && (
          <p className="mt-2 flex flex-wrap items-center gap-x-1.5 text-sm text-gedimmt">
            <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: sportColor(template.sport ?? 'kraft') }} />
            {LOCATION_LABEL[template.location]} · ca. {estimateMinutes({ exercises: list }, exercises, settings?.durationFactor ?? 1) + warmupMinutes(warmup)} Min. ·{' '}
            {list.length === 1 ? '1 Übung' : `${list.length} Übungen`}
            {changed && <span className="font-semibold text-akzent">· angepasst</span>}
          </p>
        )}
        <div className={simple ? 'hidden' : 'mt-2 flex flex-wrap gap-1.5'}>
          <span className="chip">{LOCATION_LABEL[template.location]}</span>
          <span className="chip">ca. {estimateMinutes({ exercises: list }, exercises, settings?.durationFactor ?? 1) + warmupMinutes(warmup)} Min.</span>
          <span className="chip">{list.length === 1 ? '1 Übung' : `${list.length} Übungen`}</span>
          {changed && <span className="chip text-akzent">angepasst</span>}
        </div>
        {initial.reason && <p className="mt-2 text-sm">{initial.reason}</p>}
        {template.adapted && <AdaptedNote adapted={template.adapted} />}
        {template.tuned && template.tuned.length > 0 && !changed && (
          <p className="mt-2 text-sm text-gedimmt">Für deine Wochenziele ergänzt: {template.tuned.join(', ')}.</p>
        )}
        {initial.trimmed && initial.trimmed.length > 0 && !changed && (
          <p className="mt-1 text-xs text-gedimmt">Für die Zeit gekürzt, es fehlt: {initial.trimmed.join(', ')}.</p>
        )}
      </div>

      {running ? (
        <Link to={`/training/${running.id}`} className="taste w-full">
          Es läuft schon ein Training: {running.templateName ?? 'Freies Workout'}
        </Link>
      ) : (
        <button type="button" className="taste-akzent w-full text-base" disabled={list.length === 0} onClick={() => void start()}>
          <Play size={18} className="fill-grund" aria-hidden /> {simple ? 'Training starten' : 'Workout starten'}
        </button>
      )}

      {simple && (
        <section className="space-y-2">
          <h2 className="ueberschrift">Warm-up</h2>
          <div className="karte space-y-3 p-3">
            <ChoiceCards
              label="Dauer des Warm-ups"
              value={warmOn ? warmFor : 0}
              onChange={(m) => (m === 0 ? changeWarm({ on: false }) : changeWarm({ on: true, minutes: m }))}
              options={[{ value: 0, label: 'Ohne', big: '0', unit: 'Min.' }, ...WARMUP_MINUTES.map((m, k) => ({ value: m as number, label: ['Kurz', 'Mittel', 'Lang'][k] ?? '', big: String(m), unit: 'Min.' }))]}
            />
            {warmOn && warmup.length > 0 && (
              <>
                <details>
                  <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-akzent">Warm-up ansehen · ca. {warmupMinutes(warmup)} Min.</summary>
                  <ul className="divide-y divide-rand">
                    {warmup.map((item) => (
                      <li key={item.id} className="flex items-start gap-3 py-3">
                        <div className="min-w-0 flex-1">
                          <div className="font-medium">{item.name}</div>
                          <div className="mt-0.5 text-xs text-gedimmt">{item.hint}</div>
                        </div>
                        <span className="shrink-0 whitespace-nowrap pt-0.5 text-sm font-semibold tabular-nums">{item.dose}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="pb-1 text-xs text-gedimmt">Passend zu den Übungen dieses Workouts. Im Training hakst du die Schritte ab, sie zählen nicht als Sätze.</p>
                </details>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" className="taste" onClick={() => changeWarm({ variant: warmVariant + 1 })}>
                    <RefreshCw size={16} aria-hidden /> Anderer Vorschlag
                  </button>
                  <button type="button" className="taste text-gedimmt" onClick={() => changeWarm({ on: false })}>
                    Entfernen
                  </button>
                </div>
              </>
            )}
          </div>
        </section>
      )}

      <section className={simple ? 'hidden' : 'space-y-2'}>
        {warmOn && warmup.length > 0 ? (
          <>
            <div className="flex items-center justify-between">
              <h2 className="ueberschrift">Warm-up · ca. {warmupMinutes(warmup)} Min.</h2>
              <button type="button" onClick={() => changeWarm({ on: false })} className="-mr-2 inline-flex min-h-11 items-center px-2 text-sm text-gedimmt">
                Entfernen
              </button>
            </div>
            <div className="karte overflow-hidden">
              <ul className="divide-y divide-rand">
                {warmup.map((item) => (
                  <li key={item.id} className="flex items-start gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="font-medium">{item.name}</div>
                      <div className="mt-0.5 text-xs text-gedimmt">{item.hint}</div>
                    </div>
                    <span className="shrink-0 whitespace-nowrap pt-0.5 text-sm font-semibold tabular-nums">{item.dose}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex rounded-xl bg-hoch p-1" role="group" aria-label="Dauer des Warm-ups">
              {WARMUP_MINUTES.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => changeWarm({ minutes: m })}
                  aria-pressed={warmFor === m}
                  className={`min-h-10 flex-1 rounded-lg text-sm font-semibold ${warmFor === m ? 'bg-akzent text-grund' : 'text-gedimmt'}`}
                >
                  {m} Min.
                </button>
              ))}
            </div>
            <button type="button" className="taste w-full text-gedimmt" onClick={() => changeWarm({ variant: warmVariant + 1 })}>
              <RefreshCw size={16} aria-hidden /> Anderer Vorschlag
            </button>
            <p className="text-xs text-gedimmt">Passend zu den Übungen dieses Workouts. Im Training hakst du die Schritte ab, sie zählen nicht als Sätze.</p>
          </>
        ) : (
          <button type="button" className="taste w-full" disabled={list.length === 0} onClick={() => changeWarm({ on: true })}>
            <Flame size={18} aria-hidden /> Warm-up hinzufügen
          </button>
        )}
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="ueberschrift">Übungen</h2>
          <button type="button" onClick={() => setEditing(!editing)} aria-pressed={editing} className="-mr-2 inline-flex min-h-11 items-center gap-1.5 px-2 text-sm text-akzent">
            <Pencil size={15} aria-hidden /> {editing ? 'Fertig' : 'Anpassen'}
          </button>
        </div>
        {editing && (
          <p className="text-xs text-gedimmt">
            {slotId
              ? 'Änderungen werden für diesen Termin gespeichert und zählen im Wochenplan mit. Die Vorlage bleibt, wie sie ist.'
              : 'Änderungen gelten nur für dieses Training, die Vorlage bleibt, wie sie ist.'}
            {stored && (
              <>
                {' '}
                <Link to={`/vorlage/${template.id}?bearbeiten=1`} className="text-akzent">
                  Vorlage dauerhaft ändern
                </Link>
              </>
            )}
          </p>
        )}
        {blocks.map((block, i) => (
          <div key={i} className={`karte overflow-hidden ${block.length > 1 ? 'border-l-4 border-l-akzent' : ''}`}>
            {block.length > 1 && <div className="px-4 pt-2 text-[11px] font-semibold uppercase tracking-wider text-akzent">Supersatz {block[0].supersetGroup}</div>}
            <ul className="divide-y divide-rand">
              {block.map((te) => {
                const ex = exercises.get(te.exerciseId)
                if (!ex) return null
                if (!editing) {
                  return (
                    <li key={te.exerciseId} className="flex items-start gap-3 py-3 pl-4 pr-1">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 font-medium">
                          {ex.name}
                          {ex.isStaple && <Star size={13} className="shrink-0 fill-akzent text-akzent" aria-label="Stammübung" />}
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
                }
                const first = list[0] === te
                const last = list[list.length - 1] === te
                return (
                  <li key={te.exerciseId} className="space-y-2 px-4 py-3">
                    <div className="flex items-center gap-1">
                      <div className="min-w-0 flex-1 font-medium">{ex.name}</div>
                      {(
                        [
                          [ArrowUp, 'nach oben', () => setList(moveExercise(list, te.exerciseId, -1)), first],
                          [ArrowDown, 'nach unten', () => setList(moveExercise(list, te.exerciseId, 1)), last],
                          [Link2, te.supersetGroup ? 'aus dem Supersatz lösen' : 'mit der nächsten Übung zum Supersatz verbinden', () => setList(toggleSuperset(list, te.exerciseId)), !te.supersetGroup && last],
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
                              <Stepper value={te[key]} step={1} label={`${ex.name} ${label}`} onChange={(v) => setList(patchDraft(list, te.exerciseId, { [key]: v }))} />
                            </div>
                          </div>
                        ) : null,
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button type="button" className="taste" onClick={() => setPicking(te.exerciseId)}>
                        Ersetzen
                      </button>
                      <button type="button" className="taste text-gedimmt" disabled={list.length <= 1} onClick={() => setList(removeFromDraft(list, te.exerciseId))}>
                        Entfernen
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
        {editing && (
          <div className={`grid gap-2 ${changed ? 'grid-cols-2' : ''}`}>
            <button type="button" className="taste" onClick={() => setPicking('neu')}>
              <Plus size={18} aria-hidden /> Übung hinzufügen
            </button>
            {changed && (
              <button type="button" className="taste text-gedimmt" onClick={() => setList(original)}>
                Zurücksetzen
              </button>
            )}
          </div>
        )}
        {picking && (
          <ReplaceSheet
            original={picking === 'neu' ? undefined : exercises.get(picking)}
            all={selectable ?? []}
            location={template.location}
            excludeIds={list.map((te) => te.exerciseId)}
            onPick={(e) => {
              setList(picking === 'neu' ? addToDraft(list, e) : replaceInDraft(list, picking, e))
              setPicking(null)
            }}
            onClose={() => setPicking(null)}
          />
        )}
      </section>

      {added && (
        <section className="space-y-3">
          <h2 className="ueberschrift">Wochenvolumen mit diesem Workout</h2>
          <div className="karte p-4">
            <VolumeBars targets={targets} groups={current?.groups ?? {}} added={added.groups} hideEmpty />
            <p className="mt-4 text-xs text-gedimmt">Stand der letzten 7 Tage, in Blau das, was dieses Workout dazubringt.</p>
          </div>
          {settings && list.length > 0 && (sliders || editing) ? (
            <div className="karte space-y-3 p-4">
              <div className="text-sm font-semibold">Sätze in diesem Workout je Muskelgruppe</div>
              <PlanSliders
                standardIds={[template.id]}
                slotMinutes={sliderSlots}
                draft={{
                  template: draftTemplate,
                  onApply: setList,
                  note: slotId
                    ? 'Gilt nur für diesen Termin und zählt im Wochenplan mit. Die Vorlage und deine Wochenziele bleiben, wie sie sind.'
                    : 'Gilt nur für dieses Training. Die Vorlage und deine Wochenziele bleiben, wie sie sind.',
                }}
                targets={targets}
                exercises={exercises}
                settings={settings}
                onClose={() => {
                  setSliders(false)
                  setEditing(false)
                }}
              />
            </div>
          ) : (
            settings &&
            list.length > 0 && (
              <button type="button" className="taste w-full" onClick={() => setSliders(true)}>
                <SlidersHorizontal size={16} aria-hidden /> Mit Reglern anpassen
              </button>
            )
          )}
        </section>
      )}
    </div>
  )
}
