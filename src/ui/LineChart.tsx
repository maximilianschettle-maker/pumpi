export interface Series {
  label: string
  color: string
  dashed?: boolean
  /** ein Wert je Punkt; undefined = Lücke */
  values: (number | undefined)[]
}

interface Props {
  series: Series[]
  /** Punkte, die hervorgehoben werden (Bestleistungen), bezogen auf die erste Reihe mit Wert */
  marks?: boolean[]
  /** Beschriftung links und rechts unter der Achse */
  from: string
  to: string
  unit: string
  label: string
}

const W = 320
const H = 150
const PAD = { left: 34, right: 10, top: 10, bottom: 8 }
const fmt = (n: number) => (Math.round(n * 10) / 10).toString().replace('.', ',')

/** Schlichtes Liniendiagramm: Punkte in gleichem Abstand, gemeinsame Achse für alle Reihen. */
export default function LineChart({ series, marks, from, to, unit, label }: Props) {
  const all = series.flatMap((s) => s.values.filter((v): v is number => v !== undefined))
  if (all.length === 0) return null
  const count = Math.max(...series.map((s) => s.values.length))
  let min = Math.min(...all)
  let max = Math.max(...all)
  if (min === max) {
    min -= 1
    max += 1
  }
  const span = max - min
  min -= span * 0.08
  max += span * 0.08
  const x = (i: number) => (count === 1 ? (PAD.left + W - PAD.right) / 2 : PAD.left + (i * (W - PAD.left - PAD.right)) / (count - 1))
  const y = (v: number) => PAD.top + (1 - (v - min) / (max - min)) * (H - PAD.top - PAD.bottom)
  const ticks = [max - span * 0.08, (min + max) / 2, min + span * 0.08]

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={label}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="#394758" strokeWidth={1} strokeDasharray="2 4" />
            <text x={PAD.left - 6} y={y(t) + 3.5} textAnchor="end" fontSize={10} fill="#9FACBD">
              {fmt(t)}
            </text>
          </g>
        ))}
        {series.map((s) => {
          const pts = s.values.map((v, i) => (v === undefined ? undefined : ([x(i), y(v)] as const))).filter((p) => p !== undefined)
          return (
            <g key={s.label}>
              <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke={s.color} strokeWidth={2} strokeDasharray={s.dashed ? '5 4' : undefined} strokeLinejoin="round" strokeLinecap="round" />
              {pts.length <= 24 && pts.map(([px, py]) => <circle key={px} cx={px} cy={py} r={2.5} fill={s.color} />)}
            </g>
          )
        })}
        {marks?.map((m, i) => {
          const v = series.map((s) => s.values[i]).find((val) => val !== undefined)
          return m && v !== undefined ? <circle key={i} cx={x(i)} cy={y(v)} r={5.5} fill="none" stroke="#F6CB85" strokeWidth={2} /> : null
        })}
      </svg>
      <div className="flex justify-between pl-8 text-[11px] text-gedimmt">
        <span>{from}</span>
        <span>{unit}</span>
        <span>{to}</span>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gedimmt">
        {series.map((s) => (
          <span key={s.label} className="flex items-center gap-1.5">
            <span className="h-0.5 w-4" style={{ background: s.color }} /> {s.label}
          </span>
        ))}
        {marks?.some(Boolean) && (
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full border-2" style={{ borderColor: '#F6CB85' }} /> Bestleistung
          </span>
        )}
      </div>
    </div>
  )
}
