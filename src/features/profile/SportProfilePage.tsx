import { ArrowLeft } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { saveSportProfile } from '../../db/activity.ts'
import { useSettings } from '../../db/hooks.ts'
import { db } from '../../db/schema.ts'
import { DIMENSION_LABEL, INTENSITY_LABEL, sportProfile } from '../../engine/sportLoad.ts'
import { MUSCLE_SHORT } from '../../seed/exercises.ts'
import { MODULE_BY_ID } from '../../sports/index.ts'
import { DIMENSION_IDS, INTENSITIES, MUSCLE_IDS, type SportId, type SportLoadProfile } from '../../types.ts'
import Stepper from '../../ui/Stepper.tsx'

const clamp01 = (v: number) => Math.min(1, Math.max(0, Math.round(v * 100) / 100))

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 px-4 py-2">
      <span className="min-w-0 flex-1 text-sm">{label}</span>
      <span className="flex w-36 shrink-0">{children}</span>
    </div>
  )
}

/** Sportprofil einer Einheiten-Sportart: alle Schätzwerte ansehen und ändern, ohne dass sich an der Rechnung etwas ändert. */
export default function SportProfilePage() {
  const sport = useParams().sport as SportId
  const module = MODULE_BY_ID.get(sport)
  const settings = useSettings()
  const [confirmReset, setConfirmReset] = useState(false)
  const base = module?.activity?.load
  if (!settings) return null
  const profile = sportProfile(sport, settings)
  if (!module || !base || !profile) return <p className="text-sm text-gedimmt">Für diese Sportart gibt es kein Sportprofil.</p>

  const changed = !!settings.sportProfiles?.[sport]
  // gespeichert wird das ganze Profil: so bleibt es stabil, auch wenn sich die Standardwerte später ändern
  const save = (next: SportLoadProfile) => void saveSportProfile(db, sport, next)
  const muscles = [...MUSCLE_IDS].sort((a, b) => (base.muscles[b] ?? 0) - (base.muscles[a] ?? 0))

  return (
    <div className="space-y-6">
      <div>
        <Link to="/profil" className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-gedimmt">
          <ArrowLeft size={18} aria-hidden /> Profil
        </Link>
        <h1 className="text-2xl font-bold">{module.name}: Werte</h1>
        <p className="mt-1 text-sm text-gedimmt">{profile.category}</p>
        <p className="mt-2 text-sm text-gedimmt">
          Alle Zahlen sind Schätzwerte, keine Messwerte. Ändere sie, wenn sie für dich nicht passen. Änderungen gelten sofort, auch für
          schon eingetragene Einheiten.
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="ueberschrift">Kalorien: MET je Intensität</h2>
        <div className="karte divide-y divide-rand">
          {INTENSITIES.map((i) => (
            <Row key={i} label={`${INTENSITY_LABEL[i]}${profile.defaultIntensity === i ? ' (Standard)' : ''}`}>
              <Stepper value={profile.met[i]} step={0.1} label={`MET ${INTENSITY_LABEL[i]}`} onChange={(v) => save({ ...profile, met: { ...profile.met, [i]: Math.min(20, Math.max(1, v)) } })} />
            </Row>
          ))}
        </div>
        <div>
          <div className="mb-1 text-xs text-gedimmt">Standardintensität (vorausgewählt beim Eintragen, Bezug für die Muskel-Faktoren)</div>
          <div className="flex rounded-xl bg-hoch p-1" role="group" aria-label="Standardintensität">
            {INTENSITIES.map((i) => (
              <button
                key={i}
                type="button"
                aria-pressed={profile.defaultIntensity === i}
                onClick={() => save({ ...profile, defaultIntensity: i })}
                className={`min-h-10 flex-1 rounded-lg px-1 text-xs font-semibold ${profile.defaultIntensity === i ? 'bg-akzent text-grund' : 'text-gedimmt'}`}
              >
                {INTENSITY_LABEL[i]}
              </button>
            ))}
          </div>
        </div>
        <p className="text-xs text-gedimmt">Kalorien gesamt = MET × 3,5 × Körpergewicht ÷ 200 × Minuten. Aktiv: dasselbe mit MET − 1.</p>
      </section>

      <section className="space-y-3">
        <h2 className="ueberschrift">Muskelbelastung (0 bis 1)</h2>
        <div className="karte divide-y divide-rand">
          {muscles.map((m) => (
            <Row key={m} label={MUSCLE_SHORT[m]}>
              <Stepper value={profile.muscles[m] ?? 0} step={0.05} label={`Faktor ${MUSCLE_SHORT[m]}`} onChange={(v) => save({ ...profile, muscles: { ...profile.muscles, [m]: clamp01(v) } })} />
            </Row>
          ))}
        </div>
        <p className="text-xs text-gedimmt">Der Faktor gilt für eine Stunde bei Standardintensität. Ab einem Index von 0,5 plant die App Erholung für den Muskel ein.</p>
      </section>

      <section className="space-y-3">
        <h2 className="ueberschrift">Trainingsaspekte (0 bis 1)</h2>
        <div className="karte divide-y divide-rand">
          {DIMENSION_IDS.map((d) => (
            <Row key={d} label={DIMENSION_LABEL[d]}>
              <Stepper value={profile.dimensions[d] ?? 0} step={0.05} label={`Faktor ${DIMENSION_LABEL[d]}`} onChange={(v) => save({ ...profile, dimensions: { ...profile.dimensions, [d]: clamp01(v) } })} />
            </Row>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="ueberschrift">Erholung in Stunden</h2>
        <div className="karte divide-y divide-rand">
          <Row label="mäßig beansprucht (Index 0,5)">
            <Stepper value={profile.recoveryHours[0]} step={6} label="Erholung mindestens" onChange={(v) => save({ ...profile, recoveryHours: [Math.min(v, profile.recoveryHours[1]), profile.recoveryHours[1]] })} />
          </Row>
          <Row label="voll beansprucht (Index 1,0 und mehr)">
            <Stepper value={profile.recoveryHours[1]} step={6} label="Erholung höchstens" onChange={(v) => save({ ...profile, recoveryHours: [profile.recoveryHours[0], Math.max(v, profile.recoveryHours[0])] })} />
          </Row>
        </div>
      </section>

      {changed &&
        (confirmReset ? (
          <div className="karte space-y-3 border-rot/40 p-4">
            <p className="text-sm">Alle eigenen Werte für {module.name} verwerfen und die Standardwerte nehmen?</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className="taste-gefahr" onClick={() => void saveSportProfile(db, sport, undefined).then(() => setConfirmReset(false))}>
                Zurücksetzen
              </button>
              <button type="button" className="taste" onClick={() => setConfirmReset(false)}>
                Abbrechen
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="taste w-full" onClick={() => setConfirmReset(true)}>
            Auf Standardwerte zurücksetzen
          </button>
        ))}
    </div>
  )
}
