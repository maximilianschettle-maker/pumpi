import { db } from '../db/schema.ts'
import type { Settings } from '../types.ts'

/** Wählt, welche Figur die Belastungs-Grafik zeigt. Nur Darstellung, rechnet nirgends mit. */
export default function BodyFormPicker({ settings }: { settings: Settings }) {
  const value = settings.bodyForm ?? 'm'
  return (
    <div>
      <span className="mb-1 block text-xs text-gedimmt">Körperform der Belastungs-Grafik</span>
      <div className="flex rounded-2xl bg-hoch p-1" role="group" aria-label="Körperform">
        {(
          [
            ['m', 'Männlich'],
            ['w', 'Weiblich'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={value === id}
            onClick={() => void db.settings.update('main', { bodyForm: id })}
            className={`min-h-10 flex-1 rounded-xl text-sm font-semibold ${value === id ? 'bg-akzent text-grund' : 'text-gedimmt'}`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}
