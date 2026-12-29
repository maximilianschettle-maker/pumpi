import { Search, Star, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSuggestable } from '../../db/hooks.ts'
import { exercisesForMuscle, similarExercises } from '../../engine/similar.ts'
import { MUSCLE_SHORT } from '../../seed/exercises.ts'
import { MUSCLE_IDS, type Exercise, type Location, type MuscleId } from '../../types.ts'
import InfoButton from '../../ui/ExerciseInfo.tsx'
import { EQUIPMENT_LABEL } from '../../ui/labels.ts'

interface Props {
  /** die zu ersetzende Übung; ohne sie wird eine Übung hinzugefügt */
  original?: Exercise
  all: Exercise[]
  location: Location
  /** Übungen, die schon im Workout sind */
  excludeIds: string[]
  onPick: (exercise: Exercise) => void
  onClose: () => void
}

interface Row {
  exercise: Exercise
  /** der gewählte Muskel arbeitet nur mit */
  minor?: boolean
}

/** Auswahl einer Übung: beim Ersetzen ähnliche zuerst, dazu Filter nach Muskelgruppe und Suche über alle Übungen am selben Ort. */
export default function ReplaceSheet({ original, all, location, excludeIds, onPick, onClose }: Props) {
  const [text, setText] = useState('')
  const [muscle, setMuscle] = useState<MuscleId | null>(null)
  // die Vorschläge („Ähnliche Übungen") lassen Abgewähltes und unerreichte Skill-Stufen weg; Suche und Filter zeigen alles
  const suggest = useSuggestable()
  // die Muskeln der ersetzten Übung stehen vorn
  const muscles = useMemo(() => {
    const own = original ? [...original.primaryMuscles, ...original.secondaryMuscles] : []
    // nur Muskeln, für die es überhaupt Übungen gibt (Hüftbeuger kommen bisher nur in Sportprofilen vor)
    const used = new Set(all.flatMap((e) => [...e.primaryMuscles, ...e.secondaryMuscles]))
    return [...own, ...MUSCLE_IDS.filter((m) => !own.includes(m) && used.has(m))]
  }, [original, all])

  const list = useMemo<Row[]>(() => {
    const needle = text.trim().toLowerCase()
    const exclude = original ? [original.id, ...excludeIds] : excludeIds
    if (muscle) {
      return exercisesForMuscle(muscle, all, location, exclude)
        .filter((r) => r.exercise.name.toLowerCase().includes(needle))
        .map((r) => ({ exercise: r.exercise, minor: !r.primary }))
    }
    if (!needle && original) return similarExercises(original, all.filter(suggest), location, excludeIds, true).map((exercise) => ({ exercise }))
    const skip = new Set(exclude)
    return all
      .filter((e) => !skip.has(e.id) && e.locations.includes(location) && e.name.toLowerCase().includes(needle))
      .sort((a, b) => Number(b.isStaple) - Number(a.isStaple) || a.name.localeCompare(b.name, 'de'))
      .map((exercise) => ({ exercise }))
  }, [text, muscle, original, all, location, excludeIds, suggest])

  const heading = muscle
    ? `Übungen für ${MUSCLE_SHORT[muscle]}`
    : text.trim()
      ? 'Suchergebnis'
      : original
        ? 'Ähnliche Übungen'
        : 'Stammübungen zuerst'

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-end bg-black/60" role="dialog" aria-modal="true" aria-label={original ? 'Übung ersetzen' : 'Übung hinzufügen'}>
      <div className="mx-auto flex max-h-[85%] w-full max-w-xl flex-col rounded-t-2xl border-t border-rand bg-grund">
        <div className="flex items-center justify-between px-4 pt-4">
          <div className="min-w-0">
            <div className="text-xs text-gedimmt">{original ? 'Ersetzen' : 'Hinzufügen'}</div>
            <div className="truncate font-semibold">{original ? original.name : 'Übung wählen'}</div>
          </div>
          <button type="button" onClick={onClose} aria-label="Schließen" className="flex h-11 w-11 items-center justify-center text-gedimmt">
            <X size={22} aria-hidden />
          </button>
        </div>
        <label className="relative mx-4 mt-2 block">
          <span className="sr-only">Übung suchen</span>
          <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gedimmt" aria-hidden />
          <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Alle Übungen durchsuchen" className="feld pl-10" />
        </label>
        <label className="mx-4 mt-2 block">
          <span className="sr-only">Nach Muskelgruppe filtern</span>
          <select value={muscle ?? ''} onChange={(e) => setMuscle((e.target.value || null) as MuscleId | null)} className="feld">
            <option value="">Alle Muskelgruppen</option>
            {muscles.map((m) => (
              <option key={m} value={m}>
                {MUSCLE_SHORT[m]}
              </option>
            ))}
          </select>
        </label>
        <div className="px-4 pt-2 text-xs text-gedimmt">{heading}</div>
        <ul className="flex-1 space-y-2 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {list.length === 0 && (
            <li className="text-sm text-gedimmt">
              Keine passende Übung gefunden.{!muscle && original ? ' Wähle oben eine Muskelgruppe, um weiterzusuchen.' : ''}
            </li>
          )}
          {list.map(({ exercise: e, minor }) => (
            <li key={e.id} className="karte flex items-center">
              <button type="button" onClick={() => onPick(e)} className="min-w-0 flex-1 py-3 pl-4 pr-1 text-left active:opacity-70">
                <div className="flex items-center gap-1.5 font-medium">
                  {e.name}
                  {e.isStaple && <Star size={13} className="shrink-0 fill-akzent text-akzent" aria-label="Stammübung" />}
                </div>
                <div className="mt-0.5 text-xs text-gedimmt">
                  {e.primaryMuscles.map((m) => MUSCLE_SHORT[m]).join(', ')} · {EQUIPMENT_LABEL[e.equipment]} · {e.repMin}–{e.repMax}
                  {minor && muscle ? ` · ${MUSCLE_SHORT[muscle]} arbeitet mit` : ''}
                </div>
              </button>
              <InfoButton exercise={e} className="mr-1" />
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
