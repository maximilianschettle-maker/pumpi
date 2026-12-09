import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronDown, Search, Star } from 'lucide-react'
import { useMemo, useState } from 'react'
import { db } from '../../db/schema.ts'
import { bestSet, exerciseHistory, formatKg } from '../../engine/progression.ts'
import { MUSCLE_LABELS, MUSCLE_SHORT } from '../../seed/exercises.ts'
import { MUSCLE_IDS, type Equipment, type Exercise, type Location, type MuscleId, type SetLog } from '../../types.ts'
import { EQUIPMENT_LABEL, LOCATION_LABEL } from '../../ui/labels.ts'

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

function ExerciseRow({ ex, open, onToggle }: { ex: Exercise; open: boolean; onToggle: () => void }) {
  return (
    <li className="karte">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 font-medium">
            <span className="truncate">{ex.name}</span>
            {ex.isStaple && <Star size={13} className="shrink-0 fill-akzent text-akzent" aria-label="Stammübung" />}
          </div>
          <div className="mt-0.5 truncate text-xs text-gedimmt">
            {ex.primaryMuscles.map((m) => MUSCLE_SHORT[m]).join(', ')} · {ex.locations.map((l) => LOCATION_LABEL[l]).join(' + ')} ·{' '}
            {EQUIPMENT_LABEL[ex.equipment]}
          </div>
        </div>
        <ChevronDown size={18} className={`shrink-0 text-gedimmt transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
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
      {open && <History ex={ex} />}
    </li>
  )
}

export default function ExercisesPage() {
  const all = useLiveQuery(() => db.exercises.toArray(), [])
  const [text, setText] = useState('')
  const [location, setLocation] = useState<LocationFilter>('alle')
  const [muscle, setMuscle] = useState<MuscleId | ''>('')
  const [equipment, setEquipment] = useState<Equipment | ''>('')
  const [openId, setOpenId] = useState<string | null>(null)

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

      <p className="text-xs text-gedimmt">
        {list.length} von {all.length} Übungen
      </p>

      {list.length === 0 ? (
        <p className="karte p-4 text-sm text-gedimmt">Keine Übung passt zu diesen Filtern.</p>
      ) : (
        <ul className="space-y-2">
          {list.map((ex) => (
            <ExerciseRow key={ex.id} ex={ex} open={openId === ex.id} onToggle={() => setOpenId(openId === ex.id ? null : ex.id)} />
          ))}
        </ul>
      )}
    </div>
  )
}
