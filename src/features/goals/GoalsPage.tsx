import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useExerciseMap, useSettings, useTargets, useTemplates } from '../../db/hooks.ts'
import { db } from '../../db/schema.ts'
import { GOALS, GOAL_IDS, applyGoal, budget, clampTarget, goalLabel } from '../../engine/goals.ts'
import { isLegTarget } from '../../engine/score.ts'
import type { GoalId, VolumeTarget } from '../../types.ts'
import Stepper from '../../ui/Stepper.tsx'

type Scope = 'alle' | 'beine' | 'oberkoerper'
const SCOPE_LABEL: Record<Scope, string> = { alle: 'Alle Gruppen', beine: 'Beine und Po', oberkoerper: 'Oberkörper' }

function inScope(t: VolumeTarget, scope: Scope): boolean {
  if (scope === 'alle') return true
  // Waden gehören zu den Beinen, auch wenn sie für die Erholung nicht als Beinmuskel zählen
  const legs = isLegTarget(t) || t.muscles.includes('waden')
  return scope === 'beine' ? legs : !legs && t.id !== 'core'
}

function GoalSelect({ value, onChange, label }: { value: GoalId; onChange: (g: GoalId) => void; label: string }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value as GoalId)} className="feld">
      {GOAL_IDS.map((g) => (
        <option key={g} value={g}>
          {goalLabel(g)}
        </option>
      ))}
    </select>
  )
}

/** Trainingsziel je Muskelgruppe: bestimmt, wie viele Wochensätze die Ampel verlangt. */
export default function GoalsPage() {
  const targets = useTargets()
  const templates = useTemplates()
  const exercises = useExerciseMap()
  const settings = useSettings()
  const availability = useLiveQuery(() => db.availabilityTemplates.toArray(), [])
  const [scope, setScope] = useState<Scope>('beine')
  const [scopeGoal, setScopeGoal] = useState<GoalId>('aufbau')

  const check = useMemo(() => {
    if (!targets || !templates || !exercises || !settings || !availability) return undefined
    const slots = availability.find((a) => a.isDefault)?.slots ?? []
    const available = slots.reduce((sum, s) => sum + s.maxMinutes, 0)
    return budget(targets, templates.filter((t) => t.isStandard), exercises, settings.durationFactor, available)
  }, [targets, templates, exercises, settings, availability])

  if (!targets || !check) return null

  const save = (t: VolumeTarget) => void db.targets.put(clampTarget(t))

  return (
    <div className="space-y-6">
      <div>
        <Link to="/plan" className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-gedimmt">
          <ArrowLeft size={18} aria-hidden /> Plan
        </Link>
        <h1 className="text-2xl font-bold">Ziele</h1>
        <p className="mt-1 text-sm text-gedimmt">
          Lege je Muskelgruppe fest, worauf du trainierst. Daraus ergeben sich die Wochensätze, an denen Ampel und Empfehlung
          sich ausrichten.
        </p>
      </div>

      <p className={`karte p-4 text-sm ${check.fits ? '' : 'border-gelb/40 bg-gelb/10'}`}>
        {check.fits
          ? `Passt: Die Ziele brauchen grob ${check.needed} von ${check.available} Minuten deiner Standardwoche.`
          : `Zu viel für deine Woche: Die Ziele brauchen grob ${check.needed} Minuten, deine Standardwoche hat ${check.available}. Setze einzelne Gruppen auf Erhalt oder plane mehr Zeit ein.`}
      </p>

      <section className="space-y-3">
        <h2 className="ueberschrift">Mehrere auf einmal</h2>
        <div className="karte space-y-2 p-4">
          <div className="grid grid-cols-2 gap-2">
            <select aria-label="Bereich" value={scope} onChange={(e) => setScope(e.target.value as Scope)} className="feld">
              {(Object.keys(SCOPE_LABEL) as Scope[]).map((s) => (
                <option key={s} value={s}>
                  {SCOPE_LABEL[s]}
                </option>
              ))}
            </select>
            <GoalSelect label="Ziel für den Bereich" value={scopeGoal} onChange={setScopeGoal} />
          </div>
          <button
            type="button"
            className="taste w-full"
            onClick={() => void db.targets.bulkPut(targets.filter((t) => inScope(t, scope)).map((t) => applyGoal(t, scopeGoal)))}
          >
            Übernehmen
          </button>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="ueberschrift">Je Muskelgruppe</h2>
        <ul className="space-y-2">
          {targets.map((t) => {
            const goal = t.goal ?? 'eigen'
            const preset = goal === 'eigen' ? undefined : GOALS[goal]
            return (
              <li key={t.id} className="karte space-y-2 p-4">
                <div className="space-y-2">
                  <div>
                    <div className="font-semibold">{t.label}</div>
                    <div className="text-xs text-gedimmt">
                      Minimum {t.minimum} · Ziel {t.targetMin === t.targetMax ? t.targetMin : `${t.targetMin}–${t.targetMax}`} Sätze
                      {preset?.reps && ` · ${preset.reps[0]}–${preset.reps[1]} Wdh`}
                    </div>
                  </div>
                  <div>
                    <GoalSelect label={`Ziel für ${t.label}`} value={goal} onChange={(g) => save(applyGoal(t, g))} />
                  </div>
                </div>
                {preset && <p className="text-xs text-gedimmt">{preset.hint}</p>}
                {goal === 'eigen' && (
                  <div className="grid grid-cols-3 gap-2 text-xs text-gedimmt">
                    {(
                      [
                        ['minimum', 'Minimum'],
                        ['targetMin', 'Ziel von'],
                        ['targetMax', 'Ziel bis'],
                      ] as const
                    ).map(([key, label]) => (
                      <div key={key}>
                        <div className="mb-1">{label}</div>
                        <div className="flex">
                          <Stepper
                            value={t[key]}
                            step={1}
                            label={`${t.label} ${label}`}
                            onChange={(v) => {
                              // „Ziel von" zieht „Ziel bis" mit, statt daran hängen zu bleiben
                              const next = { ...t, goal: 'eigen' as const, [key]: v }
                              if (key === 'targetMax' && v < t.targetMin) next.targetMin = v
                              save(next)
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </section>

      <p className="text-xs text-gedimmt">
        Grundlage: Für Muskelaufbau gelten 12–20 Wochensätze je Muskelgruppe als Standard (Baz-Valle 2022), mehr Sätze bringen
        mit abnehmendem Nutzen mehr (Pelland 2026). Zum Erhalten reicht sehr wenig, solange das Gewicht bleibt (Spiering 2021).
        Die Werte für Kraftausdauer und Kraft sind Richtwerte ohne feste Studienlage. Kleine Gruppen (hintere Schulter, Waden,
        Core) bekommen die Hälfte, weil sie bei vielen Übungen mitarbeiten.
      </p>
    </div>
  )
}
