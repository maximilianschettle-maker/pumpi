import { useRef } from 'react'
import { db } from '../db/schema.ts'
import { DIRECT_GROUPS, ampel, reorderTargets, type Ampel } from '../engine/volume.ts'
import type { VolumeTarget } from '../types.ts'
import { formatSets } from './labels.ts'
import { useHoldReorder } from './useHoldReorder.ts'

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
  /** Sätze, die ein geplantes Workout dazubringt: als heller Abschnitt hinter dem Ist-Stand */
  added?: Record<string, number>
  /** direkte Sätze je Zielgruppe: bei Bizeps und Trizeps steht dann „davon direkt" dabei */
  direct?: Record<string, number>
}

/**
 * Balken je Zielgruppe: Sätze gegen Minimum (dünner Strich) und Ziel (dicker Strich).
 * Gedrückt halten und ziehen ändert die Reihenfolge, sie gilt danach überall.
 */
export default function VolumeBars({ targets, groups, colored = true, hideEmpty = false, added, direct }: Props) {
  const rows = targets.filter((t) => !hideEmpty || (groups[t.id] ?? 0) + (added?.[t.id] ?? 0) > 0)
  const listRef = useRef<HTMLUListElement>(null)
  const save = (ids: string[]) =>
    void db.transaction('rw', db.targets, async () => {
      for (const { id, order } of reorderTargets(await db.targets.toArray(), ids)) await db.targets.update(id, { order })
    })
  const { order, rowProps } = useHoldReorder(rows.map((t) => t.id), save, listRef)
  const byId = new Map(rows.map((t) => [t.id, t]))
  return (
    <ul ref={listRef} className="select-none space-y-2.5">
      {order.map((id, index) => {
        const t = byId.get(id)
        if (!t) return null
        const { dragging, ...row } = rowProps(id, index)
        const sets = groups[t.id] ?? 0
        const plus = added?.[t.id] ?? 0
        // mit geplantem Workout richtet sich die Farbe nach dem Stand danach
        const status = ampel(sets + plus, t)
        const scale = Math.max(t.targetMax * 1.25, sets + plus)
        const pct = (v: number) => `${Math.min(100, (v / scale) * 100)}%`
        return (
          <li key={t.id} {...row} className={dragging ? 'relative z-10 -mx-2 -my-1 rounded-lg bg-hoch px-2 py-1 shadow-lg ring-1 ring-akzent' : undefined}>
            <div className="flex items-baseline justify-between text-sm">
              <span>
                {t.label}
                {direct && DIRECT_GROUPS.includes(t.id) && <span className="ml-2 text-xs text-gedimmt">davon direkt {formatSets(direct[t.id] ?? 0)}</span>}
              </span>
              <span className="tabular-nums text-gedimmt">
                <span className={`font-semibold ${colored ? TEXT[status] : 'text-schrift'}`}>{formatSets(sets)}</span>
                {plus > 0 && <span className="font-semibold text-akzent"> +{formatSets(plus)}</span>}
                {' / '}
                {targetText(t)}
              </span>
            </div>
            <div className="relative mt-1 h-2 rounded-full bg-hoch">
              {plus > 0 && <div className="absolute inset-y-0 left-0 rounded-full bg-akzent/60" style={{ width: pct(sets + plus) }} />}
              <div
                className={`relative h-full rounded-full ${colored ? BAR[status] : 'bg-akzent'}`}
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
