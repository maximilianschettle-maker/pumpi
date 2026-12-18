import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useExerciseMap, useSettings, useTargets, useTemplates } from '../../db/hooks.ts'
import { db } from '../../db/schema.ts'
import { GOALS, GOAL_IDS, TARGET_SETS, applyGoal, budget, clampTarget, goalLabel, targetsByRegion, targetsInSet } from '../../engine/goals.ts'
import type { GoalId, VolumeTarget } from '../../types.ts'
import ReorderList from '../../ui/ReorderList.tsx'
import Stepper from '../../ui/Stepper.tsx'

const chipClass = (active: boolean) => `min-h-9 rounded-lg px-3 text-xs font-semibold ${active ? 'bg-akzent text-grund' : 'bg-hoch text-gedimmt'}`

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
  // Zielgruppen, die gemeinsam ein Ziel bekommen sollen
  const [picked, setPicked] = useState<string[]>([])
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

      <p className={`karte p-4 text-sm ${check.fits || check.available === 0 ? '' : 'border-gelb/40 bg-gelb/10'}`}>
        {check.available === 0
          ? 'Du hast noch keinen Standardplan. Sobald du unter Plan deine Woche einträgst, siehst du hier, ob die Ziele hineinpassen.'
          : check.fits
          ? `Passt: Die Ziele brauchen grob ${check.needed} von ${check.available} Minuten deiner Standardwoche.`
          : `Zu viel für deine Woche: Die Ziele brauchen grob ${check.needed} Minuten, deine Standardwoche hat ${check.available}. Setze einzelne Gruppen auf Erhalt oder plane mehr Zeit ein.`}
      </p>

      <section className="space-y-3">
        <h2 className="ueberschrift">Mehrere auf einmal</h2>
        <div className="karte space-y-3 p-4">
          <div>
            <div className="mb-1.5 text-xs text-gedimmt">Bereich wählen</div>
            <div className="flex flex-wrap gap-1.5">
              {TARGET_SETS.map((set) => {
                const ids = targetsInSet(targets, set.id)
                if (ids.length === 0) return null
                const active = ids.length === picked.length && ids.every((id) => picked.includes(id))
                return (
                  <button key={set.id} type="button" aria-pressed={active} onClick={() => setPicked(active ? [] : ids)} className={chipClass(active)}>
                    {set.label}
                  </button>
                )
              })}
            </div>
          </div>
          <div>
            <div className="mb-1.5 text-xs text-gedimmt">Oder einzelne Gruppen an- und abwählen</div>
            <div className="flex flex-wrap gap-1.5">
              {targets.map((t) => {
                const active = picked.includes(t.id)
                return (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPicked(active ? picked.filter((id) => id !== t.id) : [...picked, t.id])}
                    className={chipClass(active)}
                  >
                    {t.label}
                  </button>
                )
              })}
            </div>
          </div>
          <GoalSelect label="Ziel für die Auswahl" value={scopeGoal} onChange={setScopeGoal} />
          <button
            type="button"
            className="taste-akzent w-full"
            disabled={picked.length === 0}
            onClick={() => void db.targets.bulkPut(targets.filter((t) => picked.includes(t.id)).map((t) => applyGoal(t, scopeGoal))).then(() => setPicked([]))}
          >
            {picked.length === 0 ? 'Erst Gruppen wählen' : `${goalLabel(scopeGoal)} für ${picked.length === 1 ? '1 Gruppe' : `${picked.length} Gruppen`} übernehmen`}
          </button>
        </div>
      </section>

      <details className="karte p-4">
        <summary className="cursor-pointer text-sm font-semibold">Reihenfolge der Muskelgruppen</summary>
        <p className="mb-3 mt-2 text-xs text-gedimmt">
          Gedrückt halten und ziehen, oder die Pfeile benutzen. In dieser Reihenfolge stehen die Gruppen überall, wo das Volumen gezeigt wird.
        </p>
        <ReorderList
          items={targets.map((t) => ({ id: t.id, label: t.label }))}
          onReorder={(ids) => void db.targets.bulkPut(targets.map((t) => ({ ...t, order: ids.indexOf(t.id) })))}
        />
      </details>

      {targetsByRegion(targets).map((region) => (
        <section key={region.id} className="space-y-3">
          <h2 className="ueberschrift">{region.label}</h2>
          <ul className="space-y-2">
            {region.targets.map((t) => {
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
      ))}

      <p className="text-xs text-gedimmt">
        Grundlage: Für Muskelaufbau gelten 12–20 Wochensätze je Muskelgruppe als Standard (Baz-Valle 2022), mehr Sätze bringen
        mit abnehmendem Nutzen mehr (Pelland 2026). Zum Erhalten reicht sehr wenig, solange das Gewicht bleibt (Spiering 2021).
        Die Werte für Kraftausdauer und Kraft sind Richtwerte ohne feste Studienlage. Kleine Gruppen (hintere Schulter, Waden,
        Core) bekommen die Hälfte, weil sie bei vielen Übungen mitarbeiten.
      </p>
    </div>
  )
}
