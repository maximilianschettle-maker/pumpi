import { DIMENSION_LABEL, SPORT_MODEL } from '../engine/sportLoad.ts'
import { MUSCLE_SHORT } from '../seed/exercises.ts'
import type { DimensionId, MuscleId } from '../types.ts'

const fmt = (n: number) => (Math.round(n * 10) / 10).toString().replace('.', ',')

function Bars({ rows, full }: { rows: [string, number][]; full: number }) {
  const scale = Math.max(full, ...rows.map(([, v]) => v))
  return (
    <ul className="space-y-1.5">
      {rows.map(([label, value]) => (
        <li key={label} className="flex items-center gap-2 text-xs">
          <span className="w-28 shrink-0 truncate">{label}</span>
          <span className="h-1.5 flex-1 rounded-full bg-hoch">
            <span className="block h-full rounded-full bg-akzent" style={{ width: `${Math.min(100, (value / scale) * 100)}%` }} />
          </span>
          <span className="w-8 shrink-0 text-right tabular-nums text-gedimmt">{fmt(value)}</span>
        </li>
      ))}
    </ul>
  )
}

interface Props {
  /** Belastungsindex je Muskel */
  muscles: Partial<Record<MuscleId, number>>
  dimensions?: Partial<Record<DimensionId, number>>
  /** Index, bei dem der Balken voll ist: 1 für eine Einheit, sonst der Wochenwert */
  full?: number
}

/** Muskelbelastung durch Sport als Balken, getrennt von den Kraft-Sätzen. */
export default function SportLoad({ muscles, dimensions, full = SPORT_MODEL.fullWeek }: Props) {
  const rows = (Object.entries(muscles) as [MuscleId, number][]).filter(([, v]) => v >= 0.05).sort((a, b) => b[1] - a[1])
  const dims = (Object.entries(dimensions ?? {}) as [DimensionId, number][]).filter(([, v]) => v >= 0.05).sort((a, b) => b[1] - a[1])
  if (rows.length === 0) return null
  return (
    <div className="space-y-4">
      <div>
        <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-gedimmt">Muskelbelastung (Index)</div>
        <Bars rows={rows.map(([m, v]) => [MUSCLE_SHORT[m], v])} full={full} />
      </div>
      {dims.length > 0 && (
        <div>
          <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-gedimmt">Trainingsaspekte</div>
          <Bars rows={dims.map(([d, v]) => [DIMENSION_LABEL[d], v])} full={full / 2} />
        </div>
      )}
      <p className="text-xs text-gedimmt">
        Schätzwerte aus Sportprofil, Dauer und Intensität. 1,0 entspricht einer Stunde bei Standardintensität für den am stärksten
        beanspruchten Muskel. Der Index ist kein Maß für Muskelaufbau und zählt nicht in die Satz-Ziele.
      </p>
    </div>
  )
}
