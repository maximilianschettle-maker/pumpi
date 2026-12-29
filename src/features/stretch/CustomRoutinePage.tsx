import { ArrowLeft, Check, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useSettings } from '../../db/hooks.ts'
import { db } from '../../db/schema.ts'
import { deleteStretchRoutine, saveStretchRoutine } from '../../db/stretch.ts'
import { REGION_LABEL, STRETCH_REGIONS, expandRoutine, routineSeconds, type StretchRoutine } from '../../engine/stretch.ts'
import { STRETCH_POSITIONS, STRETCH_POSITION_BY_ID } from '../../sports/stretching.ts'
import { useSimple } from '../../ui/simple.tsx'

function Editor({ existing }: { existing?: StretchRoutine }) {
  const simple = useSimple()
  const navigate = useNavigate()
  const [name, setName] = useState(existing?.name ?? '')
  // Reihenfolge der Auswahl ist die Reihenfolge in der Runde
  const [chosen, setChosen] = useState<string[]>(() => (existing?.positions ?? []).filter((id) => STRETCH_POSITION_BY_ID.has(id)))
  const [confirmDelete, setConfirmDelete] = useState(false)
  const minutes = Math.ceil(routineSeconds(expandRoutine(chosen, STRETCH_POSITION_BY_ID)) / 60)

  async function save(start: boolean) {
    if (!chosen.length) return
    const routine = await saveStretchRoutine(db, { id: existing?.id, name, positions: chosen })
    navigate(start ? `/dehnen/${routine.id}` : '/dehnen', { replace: true })
  }

  return (
    <div className="space-y-5">
      <div>
        <Link to="/dehnen" className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-gedimmt">
          <ArrowLeft size={18} aria-hidden /> Zurück
        </Link>
        <h1 className="text-2xl font-bold">{existing ? 'Routine bearbeiten' : 'Routine zusammenstellen'}</h1>
        <p className="mt-1 text-sm text-gedimmt">Tippe die Übungen in der Reihenfolge an, in der du sie machen willst.</p>
      </div>

      <input
        aria-label="Name der Routine"
        placeholder="Name, z. B. Abends kurz"
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={40}
        className="h-12 w-full rounded-xl bg-hoch px-4 text-base focus:outline-none"
      />

      {STRETCH_REGIONS.map((region) => (
        <section key={region} className="space-y-2">
          <h2 className="ueberschrift">{REGION_LABEL[region]}</h2>
          <ul className="karte divide-y divide-rand">
            {STRETCH_POSITIONS.filter((p) => p.region === region).map((p) => {
              const index = chosen.indexOf(p.id)
              const on = index >= 0
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left active:opacity-70"
                    onClick={() => setChosen(on ? chosen.filter((id) => id !== p.id) : [...chosen, p.id])}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold tabular-nums ${on ? `bg-akzent ${simple ? 'text-grund' : 'text-white'}` : 'bg-hoch text-gedimmt'}`}
                    >
                      {on ? index + 1 : ''}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{p.name}</span>
                      <span className="mt-0.5 block text-xs text-gedimmt">{p.hint}</span>
                    </span>
                    <span className="shrink-0 text-sm tabular-nums text-gedimmt">{p.sides ? `2 × ${p.seconds}` : p.seconds} Sek.</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}

      {existing &&
        (confirmDelete ? (
          <div className="karte space-y-3 p-4">
            <p className="text-sm text-gedimmt">Die Routine wird gelöscht. Schon eingetragene Dehn-Runden bleiben erhalten.</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className="taste" onClick={() => setConfirmDelete(false)}>
                Abbrechen
              </button>
              <button
                type="button"
                className="taste text-rot"
                onClick={async () => {
                  await deleteStretchRoutine(db, existing.id)
                  navigate('/dehnen', { replace: true })
                }}
              >
                Löschen
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="taste w-full text-gedimmt" onClick={() => setConfirmDelete(true)}>
            <Trash2 size={18} aria-hidden /> Routine löschen
          </button>
        ))}

      <div className="sticky bottom-0 z-10 -mx-4 border-t border-rand bg-grund px-4 pb-3 pt-3">
        <div className="space-y-2">
          <div className="text-center text-sm text-gedimmt">
            {chosen.length ? `${chosen.length === 1 ? '1 Position' : `${chosen.length} Positionen`} · ca. ${minutes} Min.` : 'Noch nichts ausgewählt'}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="taste" disabled={!chosen.length} onClick={() => void save(false)}>
              <Check size={18} aria-hidden /> Speichern
            </button>
            <button type="button" className="taste-akzent" disabled={!chosen.length} onClick={() => void save(true)}>
              Speichern und starten
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Eigene Dehn-Routine aus der Positions-Bibliothek zusammenstellen oder ändern. */
export default function CustomRoutinePage() {
  const { id } = useParams()
  const settings = useSettings()
  if (!settings) return null
  const existing = id ? settings.stretchRoutines?.find((r) => r.id === id) : undefined
  if (id && !existing) {
    return (
      <div className="space-y-3">
        <p className="karte p-4 text-sm text-gedimmt">Diese Routine gibt es nicht mehr.</p>
        <Link to="/dehnen" className="taste w-full">
          Zu den Routinen
        </Link>
      </div>
    )
  }
  return <Editor key={id ?? 'neu'} existing={existing} />
}
