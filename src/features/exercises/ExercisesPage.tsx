import InfoButton from '../../ui/ExerciseInfo.tsx'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronDown, Plus, Search, Star } from 'lucide-react'
import { useMemo, useState } from 'react'
import { defaultMinutesPerSet, deleteExercise, saveExercise, setFavorite, type ExerciseInput } from '../../db/exercises.ts'
import { useActiveExercises, useSettings } from '../../db/hooks.ts'
import { setExerciseMute } from '../../db/mute.ts'
import { db } from '../../db/schema.ts'
import { MUTE_ALWAYS, MUTE_WEEKS, muteState, muteUntil } from '../../engine/mute.ts'
import { bestSet, exerciseHistory, formatKg } from '../../engine/progression.ts'
import { MUSCLE_LABELS, MUSCLE_SHORT } from '../../seed/exercises.ts'
import { MUSCLE_IDS, type Equipment, type Exercise, type Location, type MuscleId, type SetLog } from '../../types.ts'
import { EQUIPMENT_LABEL, LOCATION_LABEL } from '../../ui/labels.ts'
import { useSimple } from '../../ui/simple.tsx'

type LocationFilter = 'alle' | Location

function matches(ex: Exercise, text: string, location: LocationFilter, muscle: MuscleId | '', equipment: Equipment | ''): boolean {
  if (location !== 'alle' && !ex.locations.includes(location)) return false
  if (muscle && !ex.primaryMuscles.includes(muscle) && !ex.secondaryMuscles.includes(muscle)) return false
  if (equipment && ex.equipment !== equipment) return false
  if (text && !ex.name.toLowerCase().includes(text)) return false
  return true
}

function setText(l: SetLog, seconds: boolean): string {
  const reps = `${l.reps}${seconds ? ' Sek.' : ''}`
  return l.weightKg > 0 ? `${formatKg(l.weightKg)} kg × ${reps}` : `${reps}${seconds ? '' : ' Wdh'}`
}

/** Eigene Historie und Bestleistung einer Übung. */
function History({ ex }: { ex: Exercise }) {
  const logs = useLiveQuery(() => db.setLogs.where('exerciseId').equals(ex.id).toArray(), [ex.id])
  if (!logs) return null
  const seconds = ex.unit === 'seconds'
  const history = exerciseHistory(logs, ex.id)
  const best = bestSet(logs, ex.id)
  return (
    <div className="border-t border-rand px-4 py-3 text-sm">
      <div className="ueberschrift mb-1.5">Verlauf</div>
      {history.length === 0 ? (
        <p className="text-gedimmt">Noch nicht geloggt.</p>
      ) : (
        <>
          {best && <p className="mb-1.5">Bestleistung: <span className="font-semibold">{setText(best, seconds)}</span></p>}
          <ul className="space-y-1 tabular-nums text-gedimmt">
            {history.slice(0, 5).map((h) => (
              <li key={h.sessionId} className="flex gap-3">
                <span className="w-16 shrink-0">{new Date(h.date).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' })}</span>
                <span className="text-schrift">{h.sets.map((l) => setText(l, seconds)).join(' · ')}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

const EMPTY: ExerciseInput = {
  name: '',
  primaryMuscles: [],
  secondaryMuscles: [],
  locations: ['gym'],
  equipment: 'dumbbell',
  type: 'isolation',
  repMin: 8,
  repMax: 12,
  minutesPerSet: 0,
  isStaple: false,
  unit: 'reps',
}

function MusclePicker({ label, value, onChange, disabled = [] }: { label: string; value: MuscleId[]; onChange: (v: MuscleId[]) => void; disabled?: MuscleId[] }) {
  return (
    <div>
      <div className="mb-1 text-xs text-gedimmt">{label}</div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
        {MUSCLE_IDS.map((m) => {
          const on = value.includes(m)
          return (
            <button
              key={m}
              type="button"
              aria-pressed={on}
              disabled={disabled.includes(m)}
              onClick={() => onChange(on ? value.filter((x) => x !== m) : [...value, m])}
              className={`min-h-9 rounded-full border px-3 text-xs disabled:opacity-30 ${on ? 'border-akzent bg-akzent/15 text-akzent' : 'border-rand text-gedimmt'}`}
            >
              {MUSCLE_SHORT[m]}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Formular für eine eigene Übung (neu oder ändern). */
function ExerciseForm({ initial, id, onDone }: { initial: ExerciseInput; id?: string; onDone: () => void }) {
  const [v, setV] = useState<ExerciseInput>(initial)
  const [error, setError] = useState('')
  const set = (patch: Partial<ExerciseInput>) => setV({ ...v, ...patch })
  const valid = v.name.trim() && v.primaryMuscles.length > 0 && v.locations.length > 0

  return (
    <div className="karte space-y-3 border-akzent p-4">
      <div className="font-semibold">{id ? 'Übung ändern' : 'Eigene Übung'}</div>
      <input className="feld" aria-label="Name der Übung" placeholder="Name, z. B. Ring-Dips" value={v.name} maxLength={50} onChange={(e) => set({ name: e.target.value })} />
      <MusclePicker label="Hauptmuskeln (zählen 1 Satz)" value={v.primaryMuscles} onChange={(primaryMuscles) => set({ primaryMuscles })} />
      <MusclePicker label="Nebenmuskeln (zählen 0,5 Satz)" value={v.secondaryMuscles.filter((m) => !v.primaryMuscles.includes(m))} disabled={v.primaryMuscles} onChange={(secondaryMuscles) => set({ secondaryMuscles })} />
      <div className="grid grid-cols-2 gap-2">
        <div className="flex rounded-xl bg-hoch p-1" role="group" aria-label="Ort der Übung">
          {(['gym', 'home'] as const).map((l) => {
            const on = v.locations.includes(l)
            return (
              <button
                key={l}
                type="button"
                aria-pressed={on}
                onClick={() => set({ locations: on ? v.locations.filter((x) => x !== l) : [...v.locations, l] })}
                className={`min-h-10 flex-1 rounded-lg text-sm font-semibold ${on ? 'bg-akzent text-grund' : 'text-gedimmt'}`}
              >
                {LOCATION_LABEL[l]}
              </button>
            )
          })}
        </div>
        <select aria-label="Equipment der Übung" className="feld" value={v.equipment} onChange={(e) => set({ equipment: e.target.value as Equipment })}>
          {(Object.keys(EQUIPMENT_LABEL) as Equipment[]).map((eq) => (
            <option key={eq} value={eq}>
              {EQUIPMENT_LABEL[eq]}
            </option>
          ))}
        </select>
        <select aria-label="Typ" className="feld" value={v.type} onChange={(e) => set({ type: e.target.value as Exercise['type'] })}>
          <option value="compound">Grundübung</option>
          <option value="isolation">Isolationsübung</option>
        </select>
        <select aria-label="Einheit" className="feld" value={v.unit} onChange={(e) => set({ unit: e.target.value as Exercise['unit'] })}>
          <option value="reps">Wiederholungen</option>
          <option value="seconds">Sekunden (Halten)</option>
        </select>
        <label className="text-xs text-gedimmt">
          von
          <input type="number" inputMode="numeric" min={1} className="feld mt-1" value={v.repMin} onChange={(e) => set({ repMin: Number(e.target.value) })} />
        </label>
        <label className="text-xs text-gedimmt">
          bis
          <input type="number" inputMode="numeric" min={1} className="feld mt-1" value={v.repMax} onChange={(e) => set({ repMax: Number(e.target.value) })} />
        </label>
      </div>
      <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
        Favorit (wird bevorzugt vorgeschlagen)
        <input type="checkbox" checked={v.isStaple} onChange={(e) => set({ isStaple: e.target.checked })} className="h-6 w-6 accent-akzent" />
      </label>
      <p className="text-xs text-gedimmt">
        Dauer wird mit {defaultMinutesPerSet(v.type).toString().replace('.', ',')} Min. pro Satz inklusive Pause angesetzt.
      </p>
      {error && <p className="text-sm text-rot">{error}</p>}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className="taste-akzent"
          disabled={!valid}
          onClick={async () => {
            const saved = await saveExercise(db, { ...v, minutesPerSet: 0 }, id)
            if (saved) onDone()
            else setError('Speichern hat nicht geklappt.')
          }}
        >
          Speichern
        </button>
        <button type="button" className="taste" onClick={onDone}>
          Abbrechen
        </button>
      </div>
      {id && (
        <button
          type="button"
          className="min-h-10 w-full text-sm text-gedimmt"
          onClick={async () => {
            const result = await deleteExercise(db, id)
            if (result.deleted) onDone()
            else setError(`Noch in Vorlagen: ${result.usedIn.join(', ')}. Dort zuerst entfernen oder ersetzen.`)
          }}
        >
          Übung löschen
        </button>
      )}
    </div>
  )
}

function ExerciseRow({ ex, open, onToggle, onEdit }: { ex: Exercise; open: boolean; onToggle: () => void; onEdit: () => void }) {
  const muted = muteState(ex.id, useSettings()?.exerciseMutes, new Date())
  // einfache Ansicht: lange Namen brechen um, statt abgeschnitten zu werden
  const cut = useSimple() ? 'break-words' : 'truncate'
  return (
    <li className="karte">
      <div className="flex items-center">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-3 pl-4 pr-1 text-left">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 font-medium">
            <span className={`min-w-0 ${cut}`}>{ex.name}</span>
            {ex.source === 'user' && <span className="shrink-0 rounded bg-hoch px-1.5 py-0.5 text-[10px] text-gedimmt">eigene</span>}
            {muted && <span className="shrink-0 rounded bg-hoch px-1.5 py-0.5 text-[10px] text-gelb">abgewählt</span>}
          </div>
          <div className={`mt-0.5 ${cut} text-xs text-gedimmt`}>
            {ex.primaryMuscles.map((m) => MUSCLE_SHORT[m]).join(', ')} · {ex.locations.map((l) => LOCATION_LABEL[l]).join(' + ')} ·{' '}
            {EQUIPMENT_LABEL[ex.equipment]}
          </div>
        </div>
        <ChevronDown size={18} className={`shrink-0 text-gedimmt transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      <button
        type="button"
        aria-pressed={ex.isStaple}
        aria-label={ex.isStaple ? `${ex.name}: Favorit entfernen` : `${ex.name}: als Favorit markieren`}
        onClick={() => void setFavorite(db, ex.id, !ex.isStaple)}
        className="flex h-11 w-10 shrink-0 items-center justify-center active:opacity-70"
      >
        <Star size={18} className={ex.isStaple ? 'fill-akzent text-akzent' : 'text-gedimmt'} aria-hidden />
      </button>
      <InfoButton exercise={ex} className="mr-1" />
      </div>
      {open && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 border-t border-rand px-4 py-3 text-sm">
          <dt className="text-gedimmt">Hauptmuskeln</dt>
          <dd>{ex.primaryMuscles.map((m) => MUSCLE_LABELS[m]).join(', ')}</dd>
          <dt className="text-gedimmt">Nebenmuskeln</dt>
          <dd>{ex.secondaryMuscles.length ? ex.secondaryMuscles.map((m) => MUSCLE_LABELS[m]).join(', ') : 'keine'}</dd>
          <dt className="text-gedimmt">Typ</dt>
          <dd>{ex.type === 'compound' ? 'Grundübung' : 'Isolationsübung'}</dd>
          <dt className="text-gedimmt">Bereich</dt>
          <dd>
            {ex.repMin}–{ex.repMax} {ex.unit === 'seconds' ? 'Sekunden' : 'Wiederholungen'}
          </dd>
          <dt className="text-gedimmt">Dauer</dt>
          <dd>{ex.minutesPerSet.toString().replace('.', ',')} Min. pro Satz inkl. Pause</dd>
        </dl>
      )}
      {open && (
        <div className="space-y-2 border-t border-rand px-4 py-3">
          <p className="text-xs text-gedimmt">
            {muted === 'immer'
              ? 'Abgewählt: Die App schlägt diese Übung nicht mehr vor.'
              : muted
                ? `Abgewählt bis ${muted.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}, danach wird sie wieder vorgeschlagen.`
                : `Die App darf diese Übung vorschlagen. „Vorerst" heißt ${MUTE_WEEKS} Wochen.`}
          </p>
          {muted ? (
            <button type="button" className="taste w-full" onClick={() => void setExerciseMute(db, ex.id, undefined)}>
              Wieder vorschlagen
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className="taste" onClick={() => void setExerciseMute(db, ex.id, muteUntil(new Date()))}>
                Vorerst nicht vorschlagen
              </button>
              <button type="button" className="taste" onClick={() => void setExerciseMute(db, ex.id, MUTE_ALWAYS)}>
                Nie mehr vorschlagen
              </button>
            </div>
          )}
        </div>
      )}
      {open && ex.source === 'user' && (
        <div className="border-t border-rand px-4 py-2">
          <button type="button" className="min-h-10 text-sm text-akzent" onClick={onEdit}>
            Eigene Übung ändern oder löschen
          </button>
        </div>
      )}
      {open && <History ex={ex} />}
    </li>
  )
}

export default function ExercisesPage() {
  const all = useActiveExercises()
  const [text, setText] = useState('')
  const [location, setLocation] = useState<LocationFilter>('alle')
  const [muscle, setMuscle] = useState<MuscleId | ''>('')
  const [equipment, setEquipment] = useState<Equipment | ''>('')
  const [openId, setOpenId] = useState<string | null>(null)
  // 'neu' oder die ID der Übung, die geändert wird
  const [formFor, setFormFor] = useState<string | null>(null)
  const simple = useSimple()
  const filtered = text.trim() !== '' || location !== 'alle' || muscle !== '' || equipment !== ''

  const list = useMemo(() => {
    const needle = text.trim().toLowerCase()
    return (all ?? [])
      .filter((ex) => matches(ex, needle, location, muscle, equipment))
      .sort((a, b) => Number(b.isStaple) - Number(a.isStaple) || a.name.localeCompare(b.name, 'de'))
  }, [all, text, location, muscle, equipment])

  if (!all) return null

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Übungen</h1>

      <div className="space-y-2">
        <label className="relative block">
          <span className="sr-only">Übung suchen</span>
          <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gedimmt" aria-hidden />
          <input
            type="search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Übung suchen"
            className="feld pl-10"
          />
        </label>

        <div className="flex rounded-xl bg-hoch p-1" role="group" aria-label="Ort">
          {(['alle', 'gym', 'home'] as const).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setLocation(l)}
              aria-pressed={location === l}
              className={`min-h-10 flex-1 rounded-lg text-sm font-semibold ${location === l ? 'bg-akzent text-grund' : 'text-gedimmt'}`}
            >
              {l === 'alle' ? 'Alle' : LOCATION_LABEL[l]}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <select aria-label="Muskelgruppe" value={muscle} onChange={(e) => setMuscle(e.target.value as MuscleId | '')} className="feld">
            <option value="">Alle Muskeln</option>
            {MUSCLE_IDS.map((m) => (
              <option key={m} value={m}>
                {MUSCLE_SHORT[m]}
              </option>
            ))}
          </select>
          <select aria-label="Equipment" value={equipment} onChange={(e) => setEquipment(e.target.value as Equipment | '')} className="feld">
            <option value="">Jedes Equipment</option>
            {(Object.keys(EQUIPMENT_LABEL) as Equipment[]).map((eq) => (
              <option key={eq} value={eq}>
                {EQUIPMENT_LABEL[eq]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {simple && (
        <p className="text-sm tabular-nums text-gedimmt">
          {list.length} von {all.length} Übungen
        </p>
      )}

      {formFor === null ? (
        <button type="button" className="taste w-full" onClick={() => setFormFor('neu')}>
          <Plus size={18} aria-hidden /> Eigene Übung anlegen
        </button>
      ) : (
        <ExerciseForm
          key={formFor}
          id={formFor === 'neu' ? undefined : formFor}
          initial={formFor === 'neu' ? EMPTY : (all.find((e) => e.id === formFor) ?? EMPTY)}
          onDone={() => setFormFor(null)}
        />
      )}

      {!simple && (
      <p className="text-xs text-gedimmt">
        {list.length} von {all.length} Übungen
      </p>
      )}

      {list.length === 0 ? (
        simple && filtered ? (
          <div className="karte space-y-3 p-4 text-sm text-gedimmt">
            <p>Keine Übung passt zu diesen Filtern.</p>
            <button
              type="button"
              className="taste w-full"
              onClick={() => {
                setText('')
                setLocation('alle')
                setMuscle('')
                setEquipment('')
              }}
            >
              Filter zurücksetzen
            </button>
          </div>
        ) : (
        <p className="karte p-4 text-sm text-gedimmt">Keine Übung passt zu diesen Filtern.</p>
        )
      ) : (
        <ul className="space-y-2">
          {list.map((ex) => (
            <ExerciseRow key={ex.id} ex={ex} open={openId === ex.id} onToggle={() => setOpenId(openId === ex.id ? null : ex.id)} onEdit={() => {
              setFormFor(ex.id)
              document.querySelector('main')?.scrollTo({ top: 0 })
            }} />
          ))}
        </ul>
      )}
    </div>
  )
}
