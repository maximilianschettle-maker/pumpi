import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronDown, Lock, LockOpen, RotateCcw } from 'lucide-react'
import { useMemo, useState } from 'react'
import { db } from '../../db/schema.ts'
import { applyShape, undoShape, type ShapeUndo } from '../../db/shape.ts'
import { shapePlan, targetFor, type ShapeItem } from '../../engine/shape.ts'
import { ampel } from '../../engine/volume.ts'
import type { Exercise, Settings, TemplateExercise, VolumeTarget, WorkoutTemplate } from '../../types.ts'
import { formatSets } from '../../ui/labels.ts'
import { useSimple } from '../../ui/simple.tsx'

interface Props {
  /** IDs der Workouts, die die Regler formen: der Standardplan oder ein einzelnes Workout */
  standardIds: string[]
  /** Minuten, die der Termin eines Workouts im Standardplan hergibt (nur für die Warnung, keine Grenze) */
  slotMinutes: Map<string, number>
  /** 'workout': Regler zählen die Sätze dieses einen Workouts, die Wochenziele bleiben, wie sie sind */
  scope?: 'plan' | 'workout'
  /**
   * Entwurf statt gespeicherter Vorlage (Vorschau vor dem Training): Die Regler formen diese Übungsliste, und
   * „Aktualisieren" gibt die neue Liste zurück, statt etwas an der Vorlage zu speichern.
   */
  draft?: { template: WorkoutTemplate; onApply: (list: TemplateExercise[]) => void; note: string }
  targets: VolumeTarget[]
  exercises: Map<string, Exercise>
  settings: Settings
  onClose: () => void
}

/** auf halbe Sätze gerundet: so viel zählt ein Nebenmuskel */
const half = (n: number) => Math.round(n * 2) / 2

const TEXT = { gruen: 'text-gruen', gelb: 'text-gelb', rot: 'text-rot' } as const

/**
 * Regler je Muskelgruppe: so viele Sätze soll der Standardplan pro Woche bzw. das einzelne Workout bringen. Die App
 * zeigt sofort, was sie dafür ändern würde; gespeichert wird erst mit „Aktualisieren". Wird ein Workout länger als
 * sein Termin, warnt die Vorschau, aktualisieren geht trotzdem.
 */
export default function PlanSliders({ standardIds, slotMinutes, scope = 'plan', draft, targets, exercises, settings, onClose }: Props) {
  const single = scope === 'workout' || !!draft
  // einfache Ansicht: ruhigere Liste mit größerer Schrift und beschriftetem Schloss; die Funktionen sind dieselben
  const simple = useSimple()
  // Entwurf: der Stand vor dem letzten „Aktualisieren", zum Zurücknehmen
  const [draftUndo, setDraftUndo] = useState<TemplateExercise[] | null>(null)
  // die gespeicherten Workouts, nicht die fürs Equipment angepasste Ansicht: geändert wird, was in der Datenbank steht
  const key = standardIds.join('|')
  const saved = useLiveQuery(async () => (draft ? [] : (await db.templates.bulkGet(standardIds)).flatMap((t) => t ?? [])), [key, !!draft])
  const draftTemplate = draft?.template
  const stored = useMemo(() => (draftTemplate ? [draftTemplate] : saved), [draftTemplate, saved])
  const [desired, setDesired] = useState<Record<string, number>>({})
  // Regler sind gesperrt, bis man die Gruppe antippt: so verstellt man beim Scrollen nichts aus Versehen
  const [active, setActive] = useState<string | null>(null)
  const [undo, setUndo] = useState<ShapeUndo | null>(null)

  const items = useMemo<ShapeItem[]>(
    () =>
      (stored ?? []).map((template) => ({ template, slotMinutes: slotMinutes.get(template.id) })),
    [stored, slotMinutes],
  )
  const result = useMemo(() => shapePlan({ items, desired, targets, exercises, settings }), [items, desired, targets, exercises, settings])

  if (!stored) return null
  const moved = Object.keys(desired).length > 0
  const top = single
    ? Math.max(10, ...targets.map((t) => Math.ceil(result.before[t.id] ?? 0) + 6))
    : Math.max(20, ...targets.map((t) => Math.ceil(Math.max(t.targetMax, result.before[t.id] ?? 0)) + 4))
  // Workouts, deren Dauer sich ändert, und davon die, die über ihren Termin hinausgehen
  const timed = result.minutes.filter((m) => m.after !== m.before)
  const late = timed.filter((m) => m.slot !== undefined && m.after > m.slot && m.after > m.before)

  function move(target: VolumeTarget, value: number) {
    setUndo(null)
    setDraftUndo(null)
    setDesired((d) => {
      const next = { ...d }
      // zurück auf den jetzigen Stand heißt: Gruppe nicht anfassen
      if (value === half(result.before[target.id] ?? 0)) delete next[target.id]
      else next[target.id] = value
      return next
    })
  }

  async function apply() {
    setActive(null)
    if (draft) {
      const next = result.lists.get(draft.template.id)
      if (!next) return
      setDraftUndo(draft.template.exercises)
      draft.onApply(next)
      setDesired({})
      return
    }
    // im einzelnen Workout bleiben die Wochenziele stehen: der Regler meint nur dieses Workout
    const newTargets = single ? [] : targets.filter((t) => desired[t.id] !== undefined).map((t) => targetFor(t, desired[t.id]))
    setUndo(await applyShape(db, result.lists, newTargets))
    setDesired({})
  }

  return (
    <div className="space-y-4">
      {simple ? (
        <details>
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm text-gedimmt [&::-webkit-details-marker]:hidden">
            Erst antippen, dann verschieben. So funktionieren die Regler
            <ChevronDown size={16} className="shrink-0" aria-hidden />
          </summary>
          <p className="text-sm text-gedimmt">
            {single
          ? 'Tippe eine Muskelgruppe an, um ihren Regler freizugeben. Schieb ihn dann auf die Sätze, die dieses Workout für die Gruppe bringen soll, und tippe auf „Aktualisieren". Die App passt das Workout daran an: erst mehr oder weniger Sätze bei Übungen, die schon drin sind, dann neue Übungen.'
          : 'Tippe eine Muskelgruppe an, um ihren Regler freizugeben. Schieb ihn dann auf die Sätze, die du für die Gruppe pro Woche willst, und tippe auf „Aktualisieren". Die App passt die Workouts deines Standardplans daran an: erst mehr oder weniger Sätze bei Übungen, die schon drin sind, dann neue Übungen, wo sie zum Workout passen.'}
          </p>
        </details>
      ) : (
      <p className="text-sm text-gedimmt">
          {single
            ? 'Tippe eine Muskelgruppe an, um ihren Regler freizugeben. Schieb ihn dann auf die Sätze, die dieses Workout für die Gruppe bringen soll, und tippe auf „Aktualisieren". Die App passt das Workout daran an: erst mehr oder weniger Sätze bei Übungen, die schon drin sind, dann neue Übungen.'
            : 'Tippe eine Muskelgruppe an, um ihren Regler freizugeben. Schieb ihn dann auf die Sätze, die du für die Gruppe pro Woche willst, und tippe auf „Aktualisieren". Die App passt die Workouts deines Standardplans daran an: erst mehr oder weniger Sätze bei Übungen, die schon drin sind, dann neue Übungen, wo sie zum Workout passen.'}
        </p>
      )}
      <ul className={simple ? 'divide-y divide-white/10' : 'space-y-3'}>
        {targets.map((t) => {
          const now = result.before[t.id] ?? 0
          const value = desired[t.id] ?? half(now)
          const after = result.after[t.id] ?? 0
          const changed = Math.abs(after - now) > 0.01
          return (
            <li key={t.id} className={simple ? `py-2 ${active === t.id ? '-mx-2 rounded-xl bg-hoch px-2' : ''}` : `rounded-xl ${active === t.id ? 'bg-hoch px-2 py-1.5' : ''}`}>
              <button
                type="button"
                aria-pressed={active === t.id}
                aria-label={`${t.label}: Regler ${active === t.id ? 'sperren' : 'zum Verstellen freigeben'}`}
                onClick={() => setActive(active === t.id ? null : t.id)}
                className={simple ? 'flex min-h-11 w-full items-center justify-between gap-3 text-left text-base' : 'flex min-h-9 w-full items-baseline justify-between gap-3 text-left text-sm'}
              >
                {simple ? (
                  <span className="min-w-0">
                    <span className={`block break-words font-semibold ${active === t.id ? 'text-akzent' : ''}`}>{t.label}</span>
                    <span className="flex items-center gap-1 text-xs text-gedimmt">
                      {active === t.id ? <LockOpen size={12} aria-hidden /> : <Lock size={12} aria-hidden />}
                      {active === t.id ? 'Frei: jetzt verschieben. Antippen sperrt wieder.' : 'Gesperrt: antippen zum Verstellen'}
                    </span>
                  </span>
                ) : (
                  <span className={active === t.id ? 'font-semibold text-akzent' : ''}>{t.label}</span>
                )}
                <span className="tabular-nums text-gedimmt">
                  <span className={`font-semibold ${changed ? 'text-gedimmt line-through' : TEXT[ampel(now, t)]}`}>{formatSets(now)}</span>
                  {changed && <span className="font-semibold text-akzent"> → {formatSets(after)}</span>} Sätze
                </span>
              </button>
              <div className="flex items-center gap-2">
                {active === t.id && (
                  <button type="button" aria-label={`${t.label}: einen halben Satz weniger`} disabled={value <= 0} onClick={() => move(t, Math.max(0, value - 0.5))} className={`flex shrink-0 items-center justify-center rounded-xl bg-grund text-lg font-bold disabled:opacity-30 ${simple ? 'h-11 w-11' : 'h-10 w-10'}`}>
                    −
                  </button>
                )}
              <input
                  id={`regler-${t.id}`}
                  type="range"
                  min={0}
                  max={top}
                  step={0.5}
                  value={value}
                  disabled={active !== t.id}
                  onChange={(e) => move(t, Number(e.target.value))}
                  aria-valuetext={single ? `${formatSets(value)} Sätze in diesem Workout` : `${formatSets(value)} Sätze pro Woche`}
                  className={`mt-1 h-9 w-full accent-akzent ${active === t.id ? '' : 'pointer-events-none opacity-40'}`}
                />
                {active === t.id && (
                  <button type="button" aria-label={`${t.label}: einen halben Satz mehr`} disabled={value >= top} onClick={() => move(t, Math.min(top, value + 0.5))} className={`flex shrink-0 items-center justify-center rounded-xl bg-grund text-lg font-bold disabled:opacity-30 ${simple ? 'h-11 w-11' : 'h-10 w-10'}`}>
                    +
                  </button>
                )}
              </div>
              <div className="-mt-1 flex justify-between text-[11px] tabular-nums text-gedimmt">
                <span>{single ? 'in diesem Workout' : `Ziel bisher ${t.targetMin === t.targetMax ? t.targetMin : `${t.targetMin}–${t.targetMax}`}`}</span>
                {desired[t.id] !== undefined ? <span className="font-semibold text-akzent">Wunsch {formatSets(desired[t.id])}</span> : active === t.id && !simple ? <span>jetzt verschieben</span> : null}
              </div>
            </li>
          )
        })}
      </ul>

      {moved && (
        <div className="space-y-3 rounded-2xl bg-hoch p-3">
          <div className="text-sm font-semibold">Das würde sich ändern</div>
          {result.changes.length === 0 && <p className="text-sm text-gedimmt">Nichts: Dafür gibt es keine passende Änderung.</p>}
          {result.changes.map((c) => (
            <div key={c.templateId}>
              <div className="text-sm font-medium">
                {c.name}
                {timed
                  .filter((m) => m.templateId === c.templateId)
                  .map((m) => (
                    <span key={m.templateId} className="font-normal text-gedimmt">
                      {' '}
                      · ca. {m.after} statt {m.before} Min.
                    </span>
                  ))}
              </div>
              <ul className="mt-0.5 space-y-0.5 text-sm text-gedimmt">
                {c.lines.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          ))}
          {result.unmet.map((u) => (
            <p key={u.target.id} className="text-sm text-gelb">
              {u.target.label}: {formatSets(u.got)} statt {formatSets(u.wanted)} Sätze.{' '}
              {u.got < u.wanted
                ? 'Mehr geht hier nicht: Die passenden Übungen stehen schon mit 4 Sätzen drin, oder es würde eine Gruppe wieder hochziehen, die du gesenkt hast.'
                : 'Weniger geht nicht, ohne dass ein Workout unter zwei Übungen fällt oder eine andere Gruppe unter deinen Wunsch rutscht.'}
            </p>
          ))}
          {late.length > 0 && (
            <div className="rounded-xl border border-gelb/40 bg-gelb/10 p-3 text-sm">
              <div className="font-semibold text-gelb">Geht über die Zeit hinaus</div>
              <ul className="mt-1 space-y-0.5">
                {late.map((m) => (
                  <li key={m.templateId}>
                    {m.name}: ca. {m.after} Min., dein Termin hat {m.slot} Min. ({m.after - m.slot!} Min. drüber)
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-xs text-gedimmt">Zieh einen anderen Regler runter, wenn es wieder in die Zeit passen soll. Oder aktualisiere trotzdem, dann dauert das Workout länger.</p>
            </div>
          )}
          <p className="text-xs text-gedimmt">
            {draft ? draft.note : single ? 'Deine Wochenziele bleiben, wie sie sind. Vergangene Trainings bleiben, wie sie sind.' : 'Das Ziel der bewegten Gruppen wird auf deinen Wunsch gesetzt. Vergangene Trainings bleiben, wie sie sind.'}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="taste-akzent" disabled={result.changes.length === 0} onClick={() => void apply()}>
              Aktualisieren
            </button>
            <button
              type="button"
              className="taste"
              onClick={() => {
                setDesired({})
                setActive(null)
              }}
            >
              Verwerfen
            </button>
          </div>
        </div>
      )}

      {undo && (
        <div className="flex items-center gap-3 rounded-2xl bg-hoch p-3 text-sm">
          <span className="flex-1">{single ? 'Workout aktualisiert.' : 'Plan aktualisiert.'}</span>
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

      {draft && draftUndo && (
        <div className="flex items-center gap-3 rounded-2xl bg-hoch p-3 text-sm">
          <span className="flex-1">Workout aktualisiert.</span>
          <button
            type="button"
            className="taste"
            onClick={() => {
              draft.onApply(draftUndo)
              setDraftUndo(null)
            }}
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
