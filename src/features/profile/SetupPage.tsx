import BodyFormPicker from '../../ui/BodyFormPicker.tsx'
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { saveBodyWeight } from '../../db/bodyWeight.ts'
import { useProfile, useSettings } from '../../db/hooks.ts'
import { db } from '../../db/schema.ts'
import { StandardPlanSetup } from '../plan/StandardPlanPage.tsx'
import { GearSection, SportsSection } from './sections.tsx'

const STEPS = ['Über dich', 'Sportarten', 'Equipment', 'Deine Woche', 'Fertig'] as const
const LAST = STEPS.length - 1

/** Einrichtung beim ersten Start: fünf kurze Schritte, jeder lässt sich überspringen und später im Profil ändern. */
export default function SetupPage() {
  const navigate = useNavigate()
  const profile = useProfile()
  const settings = useSettings()
  const weight = useLiveQuery(async () => (await db.bodyWeights.orderBy('date').last()) ?? null, [])
  const [step, setStep] = useState(0)
  const [name, setName] = useState<string | null>(null)
  const [kg, setKg] = useState('')
  if (!profile || !settings || weight === undefined) return null

  const hasHome = profile.some((p) => p.sport === 'kraft' || p.sport === 'calisthenics')

  async function leaveFirst() {
    const parsed = Number.parseFloat(kg.replace(',', '.'))
    if (name !== null) await db.settings.update('main', { name: name.trim() || undefined })
    if (parsed > 0) await saveBodyWeight(db, parsed)
    setStep(1)
  }

  async function finish(to: string) {
    await db.settings.update('main', { setupDone: true, goalsReviewed: true, profileReviewed: true })
    navigate(to, { replace: true })
  }

  return (
    <div className="flex min-h-full flex-col gap-6">
      <div>
        <div className="flex items-center justify-between gap-3">
          <h1 className="bg-anlauf bg-clip-text text-2xl font-bold text-transparent">Pumpi</h1>
          {step < LAST && (
            <button type="button" className="min-h-11 px-2 text-sm text-gedimmt" onClick={() => void finish('/')}>
              Überspringen
            </button>
          )}
        </div>
        <div className="mt-3 flex gap-1.5" aria-label={`Schritt ${step + 1} von ${STEPS.length}: ${STEPS[step]}`}>
          {STEPS.map((s, i) => (
            <span key={s} className={`h-1.5 flex-1 rounded-full ${i <= step ? 'bg-akzent' : 'bg-hoch'}`} />
          ))}
        </div>
      </div>

      <div className="flex-1 space-y-4">
        {step === 0 && (
          <>
            <div>
              <h2 className="text-xl font-bold">Willkommen</h2>
              <p className="mt-1 text-sm text-gedimmt">
                Pumpi plant dein Training nach dem, was du machst und was dir fehlt. Fünf kurze Schritte, alles lässt sich später ändern.
              </p>
            </div>
            <label className="block">
              <span className="mb-1 block text-xs text-gedimmt">Wie heißt du? (freiwillig)</span>
              <input className="feld" placeholder="Dein Vorname" maxLength={30} value={name ?? settings.name ?? ''} onChange={(e) => setName(e.target.value)} />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs text-gedimmt">
                Körpergewicht in kg (freiwillig{weight ? `, zuletzt ${weight.kg.toString().replace('.', ',')}` : ''}): nötig für Kalorien bei Pole Dance oder Tanzen
              </span>
              <input className="feld" inputMode="decimal" placeholder="z. B. 62,5" value={kg} onChange={(e) => setKg(e.target.value)} />
            </label>
            <BodyFormPicker settings={settings} />
          </>
        )}
        {step === 1 && (
          <>
            <div>
              <h2 className="text-xl font-bold">Was trainierst du?</h2>
              <p className="mt-1 text-sm text-gedimmt">Wähle alles, was du regelmäßig machst. Nur das taucht in Übungen, Plan und Woche auf.</p>
            </div>
            <SportsSection profile={profile} compact />
          </>
        )}
        {step === 2 && (
          <>
            <div>
              <h2 className="text-xl font-bold">Was hast du zu Hause?</h2>
              {!hasHome && <p className="mt-1 text-sm text-gedimmt">Für deine Sportarten spielt das kaum eine Rolle. Du kannst den Schritt einfach weitergehen.</p>}
            </div>
            <GearSection settings={settings} />
          </>
        )}
        {step === 3 && (
          <>
            <div>
              <h2 className="text-xl font-bold">Wie sieht deine Woche aus?</h2>
              <p className="mt-1 text-sm text-gedimmt">Sag, an welchen Tagen du was machen kannst. Die App schlägt dann die passenden Workouts vor.</p>
            </div>
            <StandardPlanSetup onSaved={() => setStep(LAST)} />
          </>
        )}
        {step === LAST && (
          <>
            <div>
              <h2 className="text-xl font-bold">{settings.name ? `Fertig, ${settings.name}` : 'Fertig'}</h2>
              <p className="mt-1 text-sm text-gedimmt">Das lohnt sich noch, muss aber nicht jetzt sein:</p>
            </div>
            <div className="karte divide-y divide-rand text-sm">
              <div className="p-4">
                <div className="font-semibold">Ziele je Muskelgruppe</div>
                <p className="mt-0.5 text-gedimmt">Muskelaufbau, Kraft, Kraftausdauer oder Erhalt. Ohne Angabe gilt überall Muskelaufbau.</p>
              </div>
              <div className="p-4">
                <div className="font-semibold">Deine Woche</div>
                <p className="mt-0.5 text-gedimmt">
                  {settings.standardCustom ? 'Dein Plan ist gespeichert. Ändern kannst du ihn jederzeit unter Plan.' : 'Du hast noch keinen eigenen Plan. Bis dahin schlägt dir die App an jedem Tag ein passendes Workout vor; unter Plan stellst du dir eine feste Woche zusammen.'}
                </p>
              </div>
            </div>
          </>
        )}
      </div>

      <div className="space-y-2 pb-2">
        {step === LAST ? (
          <>
            <button type="button" className="taste-akzent w-full" onClick={() => void finish('/')}>
              Los geht's
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className="taste" onClick={() => void finish('/ziele')}>
                Ziele wählen
              </button>
              <button type="button" className="taste" onClick={() => void finish('/standardplan')}>
                Plan ändern
              </button>
            </div>
          </>
        ) : (
          <button
            type="button"
            className={step === 3 ? 'taste w-full' : 'taste-akzent w-full'}
            onClick={() => {
              if (step === 0) void leaveFirst()
              else if (step === 2 && !settings.homeGear) void db.settings.update('main', { homeGear: [] }).then(() => setStep(3))
              else setStep(step + 1)
            }}
          >
            {step === 3 ? 'Ohne eigenen Plan weiter' : 'Weiter'}
          </button>
        )}
        {step > 0 && (
          <button type="button" className="min-h-11 w-full text-sm text-gedimmt" onClick={() => setStep(step - 1)}>
            Zurück
          </button>
        )}
      </div>
    </div>
  )
}
