import { ArrowLeft, Check } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useProfile, useSettings } from '../../db/hooks.ts'
import { setProfile } from '../../db/profile.ts'
import { db } from '../../db/schema.ts'
import { DEFAULT_SESSIONS_PER_WEEK } from '../../engine/activity.ts'
import { GEAR } from '../../engine/gear.ts'
import { MODULES, PLANNED_SPORTS } from '../../sports/index.ts'
import { DEFAULT_STRETCH_MINUTES } from '../../sports/stretching.ts'
import type { ProfileEntry, SportId } from '../../types.ts'
import Stepper from '../../ui/Stepper.tsx'

/** Welche Sportarten du machst. Nur was hier gewählt ist, taucht in der App auf. */
export default function ProfilePage() {
  const profile = useProfile()
  const settings = useSettings()
  if (!profile || !settings) return null

  const active = new Map(profile.map((p) => [p.sport, p]))
  const save = (next: ProfileEntry[]) => void setProfile(db, next)

  function toggle(sport: SportId) {
    if (active.has(sport)) save(profile!.filter((p) => p.sport !== sport))
    else {
      const module = MODULES.find((m) => m.id === sport)!
      save([...profile!, { sport, mode: module.options?.[0].id }])
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Link to="/daten" className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-gedimmt">
          <ArrowLeft size={18} aria-hidden /> Daten
        </Link>
        <h1 className="text-2xl font-bold">Profil</h1>
        <p className="mt-1 text-sm text-gedimmt">
          Wähle, was du trainierst. Nur das taucht in Übungen, Vorlagen und im Wochenplan auf. Du kannst es jederzeit ändern; abgewählte
          Sportarten behalten ihre Daten.
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="ueberschrift">Sportarten</h2>
        {MODULES.map((m) => {
          const entry = active.get(m.id)
          const only = !!entry && profile.length === 1
          return (
            <div key={m.id} className={`karte ${entry ? 'border-akzent' : ''}`}>
              <button
                type="button"
                aria-pressed={!!entry}
                disabled={only}
                onClick={() => toggle(m.id)}
                className="flex w-full items-start gap-3 p-4 text-left"
              >
                <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${entry ? 'border-akzent bg-akzent text-grund' : 'border-rand'}`}>
                  {entry && <Check size={16} aria-hidden />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{m.name}</span>
                  <span className="mt-0.5 block text-sm text-gedimmt">{m.summary}</span>
                  {m.detail && <span className="mt-1 block text-xs text-gedimmt">{m.detail}</span>}
                  {only && <span className="mt-1 block text-xs text-gedimmt">Mindestens eine Sportart bleibt gewählt.</span>}
                </span>
              </button>
              {entry && m.kind === 'mobility' && (
                <div className="space-y-2 border-t border-rand p-4">
                  <div className="text-xs text-gedimmt">Ziel: Minuten pro Woche</div>
                  <div className="flex">
                    <Stepper
                      value={entry.minutesPerWeek ?? DEFAULT_STRETCH_MINUTES}
                      step={5}
                      label="Stretching-Ziel in Minuten pro Woche"
                      onChange={(v) => save(profile.map((p) => (p.sport === m.id ? { ...p, minutesPerWeek: Math.max(5, Math.round(v)) } : p)))}
                    />
                  </div>
                </div>
              )}
              {entry && m.kind === 'activity' && (
                <div className="space-y-2 border-t border-rand p-4">
                  <div className="text-xs text-gedimmt">Ziel: Einheiten pro Woche</div>
                  <div className="flex">
                    <Stepper
                      value={entry.sessionsPerWeek ?? DEFAULT_SESSIONS_PER_WEEK}
                      step={1}
                      label={`${m.name}: Einheiten pro Woche`}
                      onChange={(v) => save(profile.map((p) => (p.sport === m.id ? { ...p, sessionsPerWeek: Math.min(14, Math.max(1, Math.round(v))) } : p)))}
                    />
                  </div>
                  <Link to={`/sportprofil/${m.id}`} className="taste w-full">
                    Kalorien- und Belastungswerte ansehen und anpassen
                  </Link>
                </div>
              )}
              {entry && m.options && active.has('kraft') && m.id !== 'kraft' && (
                <div className="space-y-2 border-t border-rand p-4">
                  <div className="text-xs text-gedimmt">Wie soll {m.name} in deinen Plan?</div>
                  {m.options.map((o) => {
                    const on = (entry.mode ?? m.options![0].id) === o.id
                    return (
                      <button
                        key={o.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => save(profile.map((p) => (p.sport === m.id ? { ...p, mode: o.id } : p)))}
                        className={`block w-full rounded-xl border px-3 py-2 text-left ${on ? 'border-akzent bg-akzent/10' : 'border-rand'}`}
                      >
                        <span className="block text-sm font-semibold">{o.label}</span>
                        <span className="block text-xs text-gedimmt">{o.description}</span>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
        {!active.has('kraft') && (
          <p className="karte border-gelb/40 bg-gelb/10 p-4 text-sm">
            Ohne Kraftsport gibt es keine Workouts fürs Gym. Passe unter „Woche" deine Termine an (Ort „Home") und speichere sie als
            Standardwoche.
          </p>
        )}
        {PLANNED_SPORTS.length > 0 && <p className="text-xs text-gedimmt">In Arbeit: {PLANNED_SPORTS.join(', ')}.</p>}
      </section>

      <section className="space-y-3">
        <h2 className="ueberschrift">Equipment zu Hause</h2>
        <p className="text-sm text-gedimmt">
          Was hast du zu Hause? Danach richtet sich, welche Übungen dir für Home-Workouts und als Ersatz angeboten werden. Stuhl, Tisch, Tür
          und Handtuch setzt die App voraus. Im Gym steht immer alles zur Wahl.
        </p>
        <div className="karte divide-y divide-rand">
          {GEAR.map((g) => {
            const on = settings.homeGear?.includes(g.id) ?? false
            return (
              <button
                key={g.id}
                type="button"
                aria-pressed={on}
                onClick={() => void db.settings.update('main', { homeGear: on ? settings.homeGear!.filter((x) => x !== g.id) : [...(settings.homeGear ?? []), g.id] })}
                className="flex w-full items-start gap-3 p-4 text-left"
              >
                <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${on ? 'border-akzent bg-akzent text-grund' : 'border-rand'}`}>
                  {on && <Check size={16} aria-hidden />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{g.label}</span>
                  <span className="mt-0.5 block text-xs text-gedimmt">{g.hint}</span>
                </span>
              </button>
            )
          })}
        </div>
        {settings.homeGear ? (
          <p className="text-xs text-gedimmt">
            Übungen, für die dir etwas fehlt, werden zu Hause nicht mehr vorgeschlagen. In bestehenden Workouts bleiben sie stehen, bis du sie ersetzt.
          </p>
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-gedimmt">Noch nichts angegeben: Bis dahin stehen alle Übungen zur Wahl.</p>
            <button type="button" className="taste w-full" onClick={() => void db.settings.update('main', { homeGear: [] })}>
              Ich habe nichts davon
            </button>
          </div>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="ueberschrift">Ziele</h2>
        <p className="text-sm text-gedimmt">Kraftsport und Calisthenics teilen sich die Ziele je Muskelgruppe. Mehr Training heißt nicht automatisch höhere Ziele.</p>
        <Link to="/ziele" className="taste w-full">
          Ziele je Muskelgruppe anpassen
        </Link>
      </section>
    </div>
  )
}
