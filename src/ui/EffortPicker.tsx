import { EFFORT_LABEL } from '../engine/activity.ts'

/** Anstrengung 1–5 mit einem Tipp. */
export default function EffortPicker({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div>
      <div className="flex rounded-xl bg-hoch p-1" role="group" aria-label="Anstrengung">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={value === n}
            aria-label={`Anstrengung ${n}: ${EFFORT_LABEL[n]}`}
            onClick={() => onChange(n)}
            className={`min-h-10 flex-1 rounded-lg text-sm font-semibold ${value === n ? 'bg-akzent text-grund' : 'text-gedimmt'}`}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="mt-1 text-center text-xs text-gedimmt">Anstrengung: {EFFORT_LABEL[value] || 'nicht angegeben'}</div>
    </div>
  )
}
