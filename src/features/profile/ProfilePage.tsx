import BodyFormPicker from '../../ui/BodyFormPicker.tsx'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { saveBodyWeight } from '../../db/bodyWeight.ts'
import { useProfile, useSettings } from '../../db/hooks.ts'
import { db } from '../../db/schema.ts'
import { formatKg } from '../../engine/progression.ts'
import { GearSection, SportsSection } from './sections.tsx'
import { useSimple } from '../../ui/simple.tsx'

function Row({ to, title, text }: { to: string; title: string; text: string }) {
  return (
    <Link to={to} className="flex min-h-14 items-center gap-3 px-4 py-3 active:opacity-70">
      <div className="min-w-0 flex-1">
        <div className="font-semibold">{title}</div>
        <div className="text-xs text-gedimmt">{text}</div>
      </div>
      <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
    </Link>
  )
}

/** Wer du bist und was du trainierst: Name, Gewicht, Sportarten, Equipment, dazu die Wege zu Zielen und Einstellungen. */
export default function ProfilePage() {
  const profile = useProfile()
  const settings = useSettings()
  const weight = useLiveQuery(async () => (await db.bodyWeights.orderBy('date').last()) ?? null, [])
  const [name, setName] = useState<string | null>(null)
  const [kg, setKg] = useState('')
  const simple = useSimple()
  if (!profile || !settings || weight === undefined) return null
  const parsedKg = Number.parseFloat(kg.replace(',', '.'))

  const nameField = (
    <label className="block">
      <span className="mb-1 block text-xs text-gedimmt">Name (für die Begrüßung)</span>
      <input
        className="feld"
        placeholder="Dein Vorname"
        maxLength={30}
        value={name ?? settings.name ?? ''}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => {
          if (name !== null) void db.settings.update('main', { name: name.trim() || undefined })
          setName(null)
        }}
      />
    </label>
  )
  const supersets = (
    <div>
      <span className="mb-1 block text-xs text-gedimmt">Supersätze (zwei Übungen im Wechsel, spart Zeit)</span>
      <div className="flex rounded-2xl bg-hoch p-1" role="group" aria-label="Supersätze">
        {(
          [
            ['ja', 'Ja'],
            ['manchmal', 'Manchmal'],
            ['nein', 'Nein'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={(settings.supersets ?? 'ja') === id}
            onClick={() => void db.settings.update('main', { supersets: id })}
            className={`min-h-10 flex-1 rounded-xl text-sm font-semibold ${(settings.supersets ?? 'ja') === id ? 'bg-akzent text-grund' : 'text-gedimmt'}`}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-xs text-gedimmt">
        {
          {
            ja: 'Die mitgelieferten Workouts behalten ihre Supersätze.',
            manchmal: 'Höchstens ein Supersatz je Workout, der Rest läuft nacheinander.',
            nein: 'Alle Übungen laufen nacheinander.',
          }[settings.supersets ?? 'ja']
        }{' '}
        Eigene Workouts bleiben, wie du sie gebaut hast.
      </p>
    </div>
  )
  const weightForm = (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void saveBodyWeight(db, parsedKg).then(() => setKg(''))
      }}
    >
      <span className="mb-1 block text-xs text-gedimmt">
        Körpergewicht{weight ? `: zuletzt ${formatKg(weight.kg)} kg` : ' (für Kalorien bei Sport-Einheiten)'}
      </span>
      <div className="flex gap-2">
        <input className="feld flex-1" inputMode="decimal" aria-label="Körpergewicht in kg" placeholder="Heute, in kg" value={kg} onChange={(e) => setKg(e.target.value)} />
        <button type="submit" className="taste" disabled={!(parsedKg > 0)}>
          Eintragen
        </button>
      </div>
    </form>
  )

  if (simple) {
    // Aufteilung nach Annis Entwurf (Abschnitt 11.1): Trainingseinstellungen als eigener Punkt
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">{settings.name ? settings.name : 'Profil'}</h1>
          <p className="mt-1 text-sm text-gedimmt">Wer du bist und was du trainierst. Nur gewählte Sportarten tauchen in der App auf; abgewählte behalten ihre Daten.</p>
        </div>

        <section className="space-y-3">
          <h2 className="ueberschrift">Über dich und Ziele</h2>
          <div className="karte space-y-4 p-4">
            {nameField}
            <BodyFormPicker settings={settings} />
          </div>
          <div className="karte">
            <Row to="/ziele" title="Ziele je Muskelgruppe" text="Muskelaufbau, Kraft, Kraftausdauer oder Erhalt. Kraftsport und Calisthenics teilen sich die Ziele." />
          </div>
        </section>

        <SportsSection profile={profile} />

        <section className="space-y-3">
          <h2 className="ueberschrift">Darstellung</h2>
          <div className="karte p-4">
            <div>
              <div className="space-y-2" role="group" aria-label="Ansicht">
                {(
                  [
                    [true, 'Einfache Ansicht', 'Dieselben Funktionen und Informationen, aber weniger Text auf einmal. Erklärungen öffnest du bei Bedarf über das Info-Symbol oder einen Aufklapper.'],
                    [false, 'Ausführliche Ansicht', 'Die bisherige Ansicht: Sätze je Muskelgruppe, Begründungen und Hinweise des Planers stehen direkt da.'],
                  ] as const
                ).map(([value, label, text]) => {
                  const on = (settings.simpleView === true) === value
                  return (
                    <button
                      key={label}
                      type="button"
                      aria-pressed={on}
                      onClick={() => void db.settings.update('main', { simpleView: value })}
                      className={`flex min-h-14 w-full items-start gap-3 rounded-2xl border p-3 text-left active:opacity-70 ${on ? 'border-akzent bg-akzent/10' : 'border-rand'}`}
                    >
                      <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${on ? 'border-akzent' : 'border-gedimmt'}`}>{on && <span className="h-2.5 w-2.5 rounded-full bg-akzent" />}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{label}</span>
                        <span className="mt-0.5 block text-xs text-gedimmt">{text}</span>
                      </span>
                    </button>
                  )
                })}
              </div>
              <p className="mt-1.5 text-xs text-gedimmt">Beim Umschalten ändert sich nur das Aussehen. Deine Daten bleiben, wie sie sind.</p>
            </div>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="ueberschrift">Trainingseinstellungen</h2>
          <div className="karte space-y-4 p-4">
            {supersets}
            {weightForm}
          </div>
          <div className="karte divide-y divide-rand">
            <Row to="/daten?teil=training" title="Pause, Töne, Block und Deload" text="Pause zwischen den Sätzen, Signalton, Trainingsblock und Deload-Woche." />
            {profile.some((p) => p.sport === 'stretching') && <Row to="/dehnen/sperren" title="Gesperrte Dehnübungen" text="Übungen, die dir nicht vorgeschlagen werden sollen." />}
          </div>
          <GearSection settings={settings} nested />
        </section>

        <section className="space-y-3">
          <h2 className="ueberschrift">Daten & Datenschutz</h2>
          <p className="text-sm text-gedimmt">Alle Daten liegen nur auf diesem Gerät. Ein Backup sichert sie als Datei.</p>
          <div className="karte divide-y divide-rand">
            <Row
              to="/daten?teil=daten"
              title="Backup exportieren oder importieren"
              text={`Letztes Backup: ${settings.lastBackupAt ? new Date(settings.lastBackupAt).toLocaleDateString('de-DE') : 'noch keins'}. Dazu Speicher und Zurücksetzen.`}
            />
            <Row to="/einrichtung" title="Einrichtung noch einmal durchgehen" text="Name, Sportarten und Equipment Schritt für Schritt." />
          </div>
        </section>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{settings.name ? settings.name : 'Profil'}</h1>
        <p className="mt-1 text-sm text-gedimmt">Wer du bist und was du trainierst. Nur gewählte Sportarten tauchen in der App auf; abgewählte behalten ihre Daten.</p>
      </div>

      <section className="space-y-3">
        <h2 className="ueberschrift">Über dich</h2>
        <div className="karte space-y-4 p-4">
          {nameField}
          <BodyFormPicker settings={settings} />
          <div>
            <span className="mb-1 block text-xs text-gedimmt">Ansicht</span>
            <div className="flex rounded-2xl bg-hoch p-1" role="group" aria-label="Ansicht">
              {(
                [
                  [true, 'Einfach'],
                  [false, 'Ausführlich'],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={label}
                  type="button"
                  aria-pressed={(settings.simpleView === true) === value}
                  onClick={() => void db.settings.update('main', { simpleView: value })}
                  className={`min-h-10 flex-1 rounded-xl text-sm font-semibold ${(settings.simpleView === true) === value ? 'bg-akzent text-grund' : 'text-gedimmt'}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-xs text-gedimmt">
              {settings.simpleView === true
                ? 'Start, Woche und Plan zeigen nur, was ansteht. Zahlen zum Volumen und Begründungen stehen in der Vorschau und unter Stats.'
                : 'Start, Woche und Plan zeigen auch Sätze je Muskelgruppe, Begründungen und Hinweise des Planers. Die einfache Ansicht bietet dasselbe in ruhigerem Aussehen und mit weniger Text auf einmal.'}
            </p>
          </div>
          {supersets}
          {weightForm}
        </div>
      </section>

      <SportsSection profile={profile} />
      <GearSection settings={settings} />

      <section className="space-y-3">
        <h2 className="ueberschrift">Mehr</h2>
        <div className="karte divide-y divide-rand">
          <Row to="/ziele" title="Ziele je Muskelgruppe" text="Muskelaufbau, Kraft, Kraftausdauer oder Erhalt. Kraftsport und Calisthenics teilen sich die Ziele." />
          <Row to="/daten" title="Einstellungen und Daten" text="Pause, Block, Deload, Backup und Export." />
          <Row to="/einrichtung" title="Einrichtung noch einmal durchgehen" text="Name, Sportarten und Equipment Schritt für Schritt." />
        </div>
      </section>
    </div>
  )
}
