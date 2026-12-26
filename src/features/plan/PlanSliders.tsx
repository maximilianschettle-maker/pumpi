import { useLiveQuery } from 'dexie-react-hooks'
import { RotateCcw } from 'lucide-react'
import { useMemo, useState } from 'react'
import { db } from '../../db/schema.ts'
import { applyShape, undoShape, type ShapeUndo } from '../../db/shape.ts'
import { estimateMinutes } from '../../engine/duration.ts'
import { shapePlan, targetFor, type ShapeItem } from '../../engine/shape.ts'
import { ampel } from '../../engine/volume.ts'
import type { Exercise, Settings, VolumeTarget } from '../../types.ts'
import { formatSets } from '../../ui/labels.ts'

interface Props {
  /** IDs der Workouts im Standardplan */
  standardIds: string[]
  /** Minuten, die der Termin eines Workouts im Standardplan höchstens hergibt */
  slotMinutes: Map<string, number>
  targets: VolumeTarget[]
  exercises: Map<string, Exercise>
  settings: Settings
  onClose: () => void
}

const TEXT = { gruen: 'text-gruen', gelb: 'text-gelb', rot: 'text-rot' } as const
/** Luft für ein Workout ohne festen Termin: so viel länger darf es durch die Regler werden. */
const FREE_ROOM = 10

/**
 * Regler je Muskelgruppe: so viele Sätze pro Woche soll der Standardplan bringen. Die App zeigt sofort, was sie
 * dafür an den Workouts ändern würde; gespeichert wird erst mit „Plan so ändern".
 */
export default function PlanSliders({ standardIds, slotMinutes, targets, exercises, settings, onClose }: Props) {
  // die gespeicherten Workouts, nicht die fürs Equipment angepasste Ansicht: geändert wird, was in der Datenbank steht
  const key = standardIds.join('|')
  const stored = useLiveQuery(async () => (await db.templates.bulkGet(standardIds)).flatMap((t) => t ?? []), [key])
  const [desired, setDesired] = useState<Record<string, number>>({})
  const [undo, setUndo] = useState<ShapeUndo | null>(null)

  const items = useMemo<ShapeItem[]>(
    () =>
      (stored ?? []).map((template) => ({
        template,
        maxMinutes: slotMinutes.get(template.id) ?? estimateMinutes(template, exercises, settings.durationFactor) + FREE_ROOM,
      })),
    [stored, slotMinutes, exercises, settings.durationFactor],
  )
  const result = useMemo(() => shapePlan({ items, desired, targets, exercises, settings }), [items, desired, targets, exercises, settings])

  if (!stored) return null
  const moved = Object.keys(desired).length > 0
  const top = Math.max(20, ...targets.map((t) => Math.ceil(Math.max(t.targetMax, result.before[t.id] ?? 0)) + 4))

  function move(target: VolumeTarget, value: number) {
    setUndo(null)
    setDesired((d) => {
      const next = { ...d }
      // zurück auf den jetzigen Stand heißt: Gruppe nicht anfassen
      if (value === Math.round(result.before[target.id] ?? 0)) delete next[target.id]
      else next[target.id] = value
      return next
    })
  }

  async function apply() {
    const newTargets = targets.filter((t) => desired[t.id] !== undefined).map((t) => targetFor(t, desired[t.id]))
    setUndo(await applyShape(db, result.lists, newTargets))
    setDesired({})
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-gedimmt">
        Schieb einen Regler auf die Sätze, die du für die Gruppe pro Woche willst. Die App passt die Workouts deines Standardplans daran an: erst mehr oder weniger Sätze bei
        Übungen, die schon drin sind, dann neue Übungen, wo sie zum Workout passen.
      </p>
      <ul className="space-y-3">
        {targets.map((t) => {
          const now = result.before[t.id] ?? 0
          const value = desired[t.id] ?? Math.round(now)
          const after = result.after[t.id] ?? 0
          const changed = Math.abs(after - now) > 0.01
          return (
            <li key={t.id}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <label htmlFor={`regler-${t.id}`}>{t.label}</label>
                <span className="tabular-nums text-gedimmt">
                  <span className={`font-semibold ${changed ? 'text-gedimmt line-through' : TEXT[ampel(now, t)]}`}>{formatSets(now)}</span>
                  {changed && <span className="font-semibold text-akzent"> → {formatSets(after)}</span>} Sätze
                </span>
              </div>
              <input
                id={`regler-${t.id}`}
                type="range"
                min={0}
                max={top}
                step={1}
                value={value}
                onChange={(e) => move(t, Number(e.target.value))}
                aria-valuetext={`${value} Sätze pro Woche`}
                className="mt-1 h-9 w-full accent-akzent"
              />
              <div className="-mt-1 flex justify-between text-[11px] tabular-nums text-gedimmt">
                <span>
                  Ziel bisher {t.targetMin === t.targetMax ? t.targetMin : `${t.targetMin}–${t.targetMax}`}
                </span>
                {desired[t.id] !== undefined && <span className="font-semibold text-akzent">Wunsch {desired[t.id]}</span>}
              </div>
            </li>
          )
        })}
      </ul>

      {moved && (
        <div className="space-y-3 rounded-2xl bg-hoch p-3">
          <div className="text-sm font-semibold">Das würde sich ändern</div>
          {result.changes.length === 0 && <p className="text-sm text-gedimmt">Nichts: Der Plan lässt sich dafür nicht sinnvoll ändern.</p>}
          {result.changes.map((c) => (
            <div key={c.templateId}>
              <div className="text-sm font-medium">{c.name}</div>
              <ul className="mt-0.5 space-y-0.5 text-sm text-gedimmt">
                {c.lines.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          ))}
          {result.unmet.map((u) => (
            <p key={u.target.id} className="text-sm text-gelb">
              {u.target.label}: {formatSets(u.got)} statt {u.wanted} Sätze.{' '}
              {u.got < u.wanted
                ? 'Mehr passt nicht in die Zeit deiner Termine oder würde andere Gruppen mit hochziehen. Verlängere einen Termin im Standardplan oder nimm ein weiteres Workout dazu.'
                : 'Weniger ginge nur, wenn eine andere Gruppe unter ihr Ziel fällt.'}
            </p>
          ))}
          <p className="text-xs text-gedimmt">Das Ziel der bewegten Gruppen wird auf deinen Wunsch gesetzt. Vergangene Trainings bleiben, wie sie sind.</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="taste-akzent" disabled={result.changes.length === 0} onClick={() => void apply()}>
              Plan so ändern
            </button>
            <button type="button" className="taste" onClick={() => setDesired({})}>
              Verwerfen
            </button>
          </div>
        </div>
      )}

      {undo && (
        <div className="flex items-center gap-3 rounded-2xl bg-hoch p-3 text-sm">
          <span className="flex-1">Plan geändert.</span>
          <button
            type="button"
            className="taste"
            onClick={() =>
              void undoShape(db, undo).then(() => {
                setUndo(null)
              })
            }
          >
            <RotateCcw size={16} aria-hidden /> Rückgängig
          </button>
        </div>
      )}

      {!moved && (
        <button type="button" className="taste w-full" onClick={onClose}>
          Fertig
        </button>
      )}
    </div>
  )
}
