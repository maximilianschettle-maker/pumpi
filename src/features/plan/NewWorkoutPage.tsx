import { ArrowLeft } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { aiCall, useAiCall, useAiStatus } from '../../ai/client.ts'
import { WorkoutAnswer } from '../../ai/contract.ts'
import { checkWorkout, workoutRequest, type CheckedWorkout } from '../../ai/workout.ts'
import { useActiveExercises, useExerciseMap, useHistory, useNow, useSettings, useSuggestable, useTargets } from '../../db/hooks.ts'
import { db } from '../../db/schema.ts'
import { createTemplate } from '../../db/templates.ts'
import { estimateMinutes } from '../../engine/duration.ts'
import { FOCUS, draftWorkout, suggestMuscles, type FocusId } from '../../engine/editor.ts'
import { MUSCLE_ORDER } from '../../engine/generate.ts'
import { blockedMuscles, lastLoads } from '../../engine/recovery.ts'
import { sportBlocks } from '../../engine/sportLoad.ts'
import { windowStart } from '../../engine/time.ts'
import { loggedVolume } from '../../engine/volume.ts'
import { MUSCLE_SHORT } from '../../seed/exercises.ts'
import type { Location, MuscleId } from '../../types.ts'
import { LOCATION_LABEL } from '../../ui/labels.ts'

const MINUTES = [15, 20, 30, 45, 60]

/** Geführter Modus: Rahmen wählen, die App stellt einen Entwurf zusammen, danach prüfen und anpassen. */
export default function NewWorkoutPage() {
  const navigate = useNavigate()
  const now = useNow()
  const exercises = useExerciseMap()
  const selectable = useActiveExercises()
  const suggest = useSuggestable()
  const targets = useTargets()
  const settings = useSettings()
  const history = useHistory(now)
  const [name, setName] = useState('')
  const [location, setLocation] = useState<Location>('gym')
  const [minutes, setMinutes] = useState(30)
  const [muscles, setMuscles] = useState<MuscleId[]>([])
  const [quick, setQuick] = useState<FocusId | 'vorschlag' | null>(null)
  const ai = useAiStatus()
  const [wish, setWish] = useState('')
  const aiDraft = useAiCall<CheckedWorkout>()

  // „Vorschlag": was gerade Volumen braucht und erholt ist
  const suggested = useMemo(() => {
    if (!exercises || !targets || !settings || !history) return []
    const volume = loggedVolume(history.logs, exercises, targets, windowStart(now), now)
    const loads = lastLoads(history.logs, exercises, now)
    const blocked = new Set<MuscleId>()
    for (const ex of exercises.values()) for (const b of blockedMuscles(ex, loads, settings, now, sportBlocks(history.sessions, settings))) blocked.add(b.muscle)
    return suggestMuscles(targets, volume.groups, blocked)
  }, [exercises, targets, settings, history, now])

  function askAi() {
    if (!exercises || !selectable || !targets || !settings || !history) return
    const volume = loggedVolume(history.logs, exercises, targets, windowStart(now), now)
    const loads = lastLoads(history.logs, exercises, now)
    const blocked = selectable.flatMap((ex) => blockedMuscles(ex, loads, settings, now, sportBlocks(history.sessions, settings)))
    void aiDraft.run(async () => checkWorkout(await aiCall('/api/workout', WorkoutAnswer, workoutRequest(wish, selectable, targets, volume, blocked)), selectable))
  }

  async function createFromAi(w: CheckedWorkout) {
    const template = await createTemplate(db, { name: w.name || 'KI-Workout', location: w.location, exercises: w.exercises })
    navigate(`/vorlage/${template.id}?bearbeiten=1`, { replace: true })
  }

  const draft = useMemo(
    () => (selectable && muscles.length ? draftWorkout(selectable.filter(suggest), { location, minutes, muscles, factor: settings?.durationFactor ?? 1 }) : []),
    [selectable, muscles, location, minutes, settings, suggest],
  )

  if (!exercises || !targets || !settings) return null

  const defaultName = quick === 'vorschlag' || !quick ? `Mein ${LOCATION_LABEL[location]}-Workout` : `${FOCUS[quick].label} ${LOCATION_LABEL[location]}`

  async function create(list = draft) {
    const template = await createTemplate(db, { name: name || defaultName, location, exercises: list })
    navigate(`/vorlage/${template.id}?bearbeiten=1`, { replace: true })
  }

  return (
    <div className="space-y-6">
      <div>
        <Link to="/plan" className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-gedimmt">
          <ArrowLeft size={18} aria-hidden /> Plan
        </Link>
        <h1 className="text-2xl font-bold">Neues Workout</h1>
      </div>

      {ai.configured && (
        <section className="space-y-2">
          <h2 className="ueberschrift">Per Text (KI)</h2>
          <textarea
            className="feld min-h-20 py-2"
            aria-label="Wunsch in eigenen Worten"
            placeholder="z. B. 20 Minuten zu Hause für Brust und Trizeps"
            maxLength={500}
            value={wish}
            onChange={(e) => setWish(e.target.value)}
          />
          <button type="button" className="taste w-full" disabled={!ai.online || aiDraft.busy || wish.trim().length < 3 || !selectable} onClick={askAi}>
            {aiDraft.busy ? 'Claude stellt zusammen …' : 'Entwurf von Claude'}
          </button>
          {!ai.online && <p className="text-xs text-gedimmt">Kein Netz: Die KI pausiert, der geführte Weg unten geht weiter.</p>}
          {aiDraft.error && <p className="text-sm text-rot">{aiDraft.error}</p>}
          {aiDraft.data && (
            <div className="karte">
              <div className="px-4 pt-3">
                <div className="font-semibold">{aiDraft.data.name || 'KI-Workout'}</div>
                <div className="text-xs text-gedimmt">
                  {LOCATION_LABEL[aiDraft.data.location]}
                  {aiDraft.data.exercises.length > 0 && ` · ca. ${estimateMinutes({ exercises: aiDraft.data.exercises }, exercises, settings.durationFactor)} Min.`}
                </div>
              </div>
              {aiDraft.data.exercises.length > 0 && (
                <ul className="mt-2 divide-y divide-rand border-t border-rand">
                  {aiDraft.data.exercises.map((te) => (
                    <li key={te.exerciseId} className="flex justify-between gap-3 px-4 py-2.5 text-sm">
                      <span className="min-w-0 truncate">{exercises.get(te.exerciseId)?.name}</span>
                      <span className="shrink-0 tabular-nums text-gedimmt">
                        {te.sets}×{te.repMin}–{te.repMax}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="space-y-2 border-t border-rand p-4">
                {aiDraft.data.note && <p className="text-sm">{aiDraft.data.note}</p>}
                {aiDraft.data.dropped.length > 0 && <p className="text-xs text-gedimmt">Von der App gestrichen: {aiDraft.data.dropped.join('; ')}.</p>}
                {aiDraft.data.exercises.length === 0 ? (
                  <p className="text-sm text-gedimmt">Daraus ist kein Workout geworden. Formuliere den Wunsch anders oder nimm den geführten Weg.</p>
                ) : (
                  <button type="button" className="taste-akzent w-full" onClick={() => void createFromAi(aiDraft.data!)}>
                    Anlegen und prüfen
                  </button>
                )}
              </div>
            </div>
          )}
          <p className="text-xs text-gedimmt">Der Entwurf wird erst nach deinem Tippen angelegt; danach prüfst du ihn wie jedes andere Workout.</p>
        </section>
      )}

      <section className="space-y-2">
        <h2 className="ueberschrift">1. Rahmen</h2>
        <div className="grid grid-cols-2 gap-2">
          <div className="flex rounded-xl bg-hoch p-1" role="group" aria-label="Ort">
            {(['gym', 'home'] as const).map((l) => (
              <button
                key={l}
                type="button"
                aria-pressed={location === l}
                onClick={() => setLocation(l)}
                className={`min-h-10 flex-1 rounded-lg text-sm font-semibold ${location === l ? 'bg-akzent text-grund' : 'text-gedimmt'}`}
              >
                {LOCATION_LABEL[l]}
              </button>
            ))}
          </div>
          <select aria-label="Dauer" className="feld" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
            {MINUTES.map((m) => (
              <option key={m} value={m}>
                {m} Min.
              </option>
            ))}
          </select>
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="ueberschrift">2. Muskelgruppen</h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={quick === 'vorschlag'}
            disabled={suggested.length === 0}
            className={`taste ${quick === 'vorschlag' ? 'border-akzent text-akzent' : ''}`}
            onClick={() => {
              setQuick('vorschlag')
              setMuscles(suggested)
            }}
          >
            Vorschlag
          </button>
          {(Object.keys(FOCUS) as FocusId[]).map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={quick === id}
              className={`taste ${quick === id ? 'border-akzent text-akzent' : ''}`}
              onClick={() => {
                setQuick(id)
                setMuscles(FOCUS[id].muscles)
              }}
            >
              {FOCUS[id].label}
            </button>
          ))}
        </div>
        <p className="text-xs text-gedimmt">„Vorschlag" nimmt, was gerade Volumen braucht und erholt ist. Oder einzeln wählen:</p>
        <div className="flex flex-wrap gap-1.5">
          {MUSCLE_ORDER.map((m) => {
            const on = muscles.includes(m)
            return (
              <button
                key={m}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  setQuick(null)
                  setMuscles(on ? muscles.filter((x) => x !== m) : [...muscles, m])
                }}
                className={`min-h-9 rounded-full border px-3 text-xs ${on ? 'border-akzent bg-akzent/15 text-akzent' : 'border-rand text-gedimmt'}`}
              >
                {MUSCLE_SHORT[m]}
              </button>
            )
          })}
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="ueberschrift">3. Entwurf</h2>
        {muscles.length === 0 ? (
          <p className="karte p-4 text-sm text-gedimmt">Wähle Muskelgruppen, dann stellt die App einen Entwurf zusammen: Stammübungen zuerst, dann Grundübungen, dann Isolation.</p>
        ) : draft.length === 0 ? (
          <p className="karte p-4 text-sm text-gedimmt">
            Für {LOCATION_LABEL[location]} und {minutes} Minuten findet sich nichts Passendes. Gib mehr Zeit oder wähle andere Muskelgruppen.
          </p>
        ) : (
          <div className="karte">
            <ul className="divide-y divide-rand">
              {draft.map((te) => (
                <li key={te.exerciseId} className="flex justify-between gap-3 px-4 py-2.5 text-sm">
                  <span className="min-w-0 truncate">{exercises.get(te.exerciseId)?.name}</span>
                  <span className="shrink-0 tabular-nums text-gedimmt">
                    {te.sets}×{te.repMin}–{te.repMax}
                  </span>
                </li>
              ))}
            </ul>
            <p className="border-t border-rand px-4 py-2.5 text-xs text-gedimmt">
              ca. {estimateMinutes({ exercises: draft }, exercises, settings.durationFactor)} Min. Im nächsten Schritt kannst du alles ändern und bekommst Hinweise.
            </p>
          </div>
        )}
        <label className="block">
          <span className="mb-1 block text-xs text-gedimmt">Name</span>
          <input className="feld" value={name} onChange={(e) => setName(e.target.value)} placeholder={defaultName} maxLength={40} />
        </label>
        <button type="button" className="taste-akzent w-full" disabled={draft.length === 0} onClick={() => void create()}>
          Anlegen und prüfen
        </button>
        <button type="button" className="min-h-10 w-full text-sm text-gedimmt" onClick={() => void create([])}>
          Lieber leer anfangen und selbst zusammenstellen
        </button>
      </section>
    </div>
  )
}
