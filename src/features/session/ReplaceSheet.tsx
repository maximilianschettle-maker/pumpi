import { Search, Star, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { similarExercises } from '../../engine/similar.ts'
import { MUSCLE_SHORT } from '../../seed/exercises.ts'
import type { Exercise, Location } from '../../types.ts'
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

/** Auswahl einer Übung: beim Ersetzen ähnliche zuerst, per Suche alle Übungen am selben Ort. */
export default function ReplaceSheet({ original, all, location, excludeIds, onPick, onClose }: Props) {
  const [text, setText] = useState('')
  const list = useMemo(() => {
    const needle = text.trim().toLowerCase()
    if (!needle && original) return similarExercises(original, all, location, excludeIds)
    const exclude = new Set(original ? [original.id, ...excludeIds] : excludeIds)
    return all
      .filter((e) => !exclude.has(e.id) && e.locations.includes(location) && e.name.toLowerCase().includes(needle))
      .sort((a, b) => Number(b.isStaple) - Number(a.isStaple) || a.name.localeCompare(b.name, 'de'))
  }, [text, original, all, location, excludeIds])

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
        <div className="px-4 pt-3 text-xs text-gedimmt">{text.trim() ? 'Suchergebnis' : original ? 'Ähnliche Übungen' : 'Stammübungen zuerst'}</div>
        <ul className="flex-1 space-y-2 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {list.length === 0 && <li className="text-sm text-gedimmt">Keine passende Übung gefunden.</li>}
          {list.map((e) => (
            <li key={e.id}>
              <button type="button" onClick={() => onPick(e)} className="karte w-full px-4 py-3 text-left active:opacity-70">
                <div className="flex items-center gap-1.5 font-medium">
                  {e.name}
                  {e.isStaple && <Star size={13} className="shrink-0 fill-akzent text-akzent" aria-label="Stammübung" />}
                </div>
                <div className="mt-0.5 text-xs text-gedimmt">
                  {e.primaryMuscles.map((m) => MUSCLE_SHORT[m]).join(', ')} · {EQUIPMENT_LABEL[e.equipment]} · {e.repMin}–{e.repMax}
                </div>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
