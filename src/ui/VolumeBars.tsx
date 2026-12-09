import { ampel, type Ampel } from '../engine/volume.ts'
import type { VolumeTarget } from '../types.ts'
import { formatSets } from './labels.ts'

const BAR: Record<Ampel, string> = { gruen: 'bg-gruen', gelb: 'bg-gelb', rot: 'bg-rot' }
const TEXT: Record<Ampel, string> = { gruen: 'text-gruen', gelb: 'text-gelb', rot: 'text-rot' }

function targetText(t: VolumeTarget): string {
  return t.targetMin === t.targetMax ? `${t.targetMin}` : `${t.targetMin}–${t.targetMax}`
}

interface Props {
  targets: VolumeTarget[]
  /** Sätze je Zielgruppe */
  groups: Record<string, number>
  /** false: Balken ohne Ampelfarbe (Anteil eines einzelnen Workouts am Wochenziel) */
  colored?: boolean
  /** Gruppen ohne Sätze ausblenden */
  hideEmpty?: boolean
}

/** Balken je Zielgruppe: Sätze gegen Minimum (dünner Strich) und Ziel (dicker Strich). */
export default function VolumeBars({ targets, groups, colored = true, hideEmpty = false }: Props) {
  const rows = targets.filter((t) => !hideEmpty || (groups[t.id] ?? 0) > 0)
  return (
    <ul className="space-y-2.5">
      {rows.map((t) => {
        const sets = groups[t.id] ?? 0
        const status = ampel(sets, t)
        const scale = Math.max(t.targetMax * 1.25, sets)
        const pct = (v: number) => `${Math.min(100, (v / scale) * 100)}%`
        return (
          <li key={t.id}>
            <div className="flex items-baseline justify-between text-sm">
              <span>{t.label}</span>
              <span className="tabular-nums text-gedimmt">
                <span className={`font-semibold ${colored ? TEXT[status] : 'text-schrift'}`}>{formatSets(sets)}</span>
                {' / '}
                {targetText(t)}
              </span>
            </div>
            <div className="relative mt-1 h-2 rounded-full bg-hoch">
              <div
                className={`h-full rounded-full ${colored ? BAR[status] : 'bg-akzent'}`}
                style={{ width: pct(sets) }}
              />
              {t.minimum > 0 && (
                <div className="absolute -top-0.5 h-3 w-px bg-gedimmt/70" style={{ left: pct(t.minimum) }} />
              )}
              <div className="absolute -top-1 h-4 w-0.5 rounded bg-schrift" style={{ left: pct(t.targetMin) }} />
            </div>
          </li>
        )
      })}
    </ul>
  )
}
