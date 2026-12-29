import { Check, ChevronDown } from 'lucide-react'
import { Link } from 'react-router-dom'
import { setProfile } from '../../db/profile.ts'
import { db } from '../../db/schema.ts'
import { DEFAULT_SESSIONS_PER_WEEK } from '../../engine/activity.ts'
import { GEAR } from '../../engine/gear.ts'
import { MODULES, PLANNED_SPORTS } from '../../sports/index.ts'
import { DEFAULT_STRETCH_MINUTES } from '../../sports/stretching.ts'
import type { ReactNode } from 'react'
import type { ProfileEntry, Settings, SportId } from '../../types.ts'
import Stepper from '../../ui/Stepper.tsx'
import { SportStripe, useSimple } from '../../ui/simple.tsx'

/** Einfache Ansicht: Equipment in Gruppen. Was hier nicht steht, landet unter „Weiteres". */
const GEAR_GROUPS: { title: string; ids: string[] }[] = [
  { title: 'Stangen, Griffe und Ringe', ids: ['stange', 'griffe', 'parallettes', 'ringe', 'sprossenwand'] },
  { title: 'Gewichte', ids: ['kurzhanteln', 'langhantel', 'szstange', 'weste'] },
  { title: 'Kleines Zubehör', ids: ['baender', 'abwheel'] },
]

/** Sportarten wählen, je Sportart ihre Einstellungen. Gemeinsam für Profil und Einrichtung. */
export function SportsSection({ profile, compact = false }: { profile: ProfileEntry[]; compact?: boolean }) {
  const active = new Map(profile.map((p) => [p.sport, p]))
  const save = (next: ProfileEntry[]) => void setProfile(db, next)
  const simple = useSimple()

  function toggle(sport: SportId) {
    if (active.has(sport)) save(profile.filter((p) => p.sport !== sport))
    else {
      const module = MODULES.find((m) => m.id === sport)!
      save([...profile, { sport, mode: module.options?.[0].id }])
    }
  }

  return (
      <section className="space-y-3">
        <h2 className="ueberschrift">Sportarten</h2>
        {MODULES.map((m) => {
          const entry = active.get(m.id)
          const only = !!entry && profile.length === 1
          // einfache Ansicht im Profil: Erklärung und Einstellungen sind eingeklappt, die Karte zeigt nur Name und Ziel
          const folded = simple && !compact
          const goal =
            m.kind === 'mobility'
              ? `Ziel: ${entry?.minutesPerWeek ?? DEFAULT_STRETCH_MINUTES} Min. pro Woche`
              : m.kind === 'activity'
                ? `Ziel: ${entry?.sessionsPerWeek ?? DEFAULT_SESSIONS_PER_WEEK} Einheiten pro Woche`
                : 'Einstellungen'
          const fold = (title: string, body: ReactNode) => (
            <details className="group border-t border-rand px-4">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm text-gedimmt [&::-webkit-details-marker]:hidden">
                {title}
                <ChevronDown size={16} className="shrink-0 transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <div className="space-y-2 pb-4">{body}</div>
            </details>
          )
          const options = entry && (
            <>
              {m.kind === 'mobility' && (
                <>
                  <div className="text-xs text-gedimmt">Ziel: Minuten pro Woche</div>
                  <div className="flex">
                    <Stepper
                      value={entry.minutesPerWeek ?? DEFAULT_STRETCH_MINUTES}
                      step={5}
                      label="Flexibility & Mobility: Ziel in Minuten pro Woche"
                      onChange={(v) => save(profile.map((p) => (p.sport === m.id ? { ...p, minutesPerWeek: Math.max(5, Math.round(v)) } : p)))}
                    />
                  </div>
                  <div className="pt-1 text-xs text-gedimmt">Optional dazu: Einheiten pro Woche (0 = kein Einheitenziel)</div>
                  <div className="flex">
                    <Stepper
                      value={entry.sessionsPerWeek ?? 0}
                      step={1}
                      label={`${m.name}: Einheiten pro Woche`}
                      onChange={(v) => save(profile.map((p) => (p.sport === m.id ? { ...p, sessionsPerWeek: Math.min(14, Math.max(0, Math.round(v))) } : p)))}
                    />
                  </div>
                </>
              )}
              {m.kind === 'activity' && (
                <>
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
                </>
              )}
              {m.templates.length > 0 && (
                <Link to="/standardplan" className="taste w-full">
                  Workouts im Standardplan einplanen
                </Link>
              )}
            </>
          )
          const hasOptions = !!entry && (m.kind === 'mobility' || m.kind === 'activity' || m.templates.length > 0)
          return (
            <div key={m.id} className={`karte ${entry ? 'border-akzent' : ''}`}>
              <button
                type="button"
                aria-pressed={!!entry}
                disabled={only}
                onClick={() => toggle(m.id)}
                className="flex w-full items-start gap-3 p-4 text-left"
              >
                {simple && <SportStripe sport={m.id} className="-ml-1" />}
                <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${entry ? 'border-akzent bg-akzent text-grund' : 'border-rand'}`}>
                  {entry && <Check size={16} aria-hidden />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{m.name}</span>
                  {!folded && <span className="mt-0.5 block text-sm text-gedimmt">{m.summary}</span>}
                  {!folded && m.detail && <span className="mt-1 block text-xs text-gedimmt">{m.detail}</span>}
                  {only && <span className="mt-1 block text-xs text-gedimmt">Mindestens eine Sportart bleibt gewählt.</span>}
                </span>
              </button>
              {folded &&
                fold(
                  'Was ist das?',
                  <>
                    <p className="text-sm text-gedimmt">{m.summary}</p>
                    {m.detail && <p className="text-xs text-gedimmt">{m.detail}</p>}
                  </>,
                )}
              {folded && hasOptions && fold(goal, options)}
              {!folded && (
                <>
              {entry && m.kind === 'mobility' && (
                <div className="space-y-2 border-t border-rand p-4">
                  <div className="text-xs text-gedimmt">Ziel: Minuten pro Woche</div>
                  <div className="flex">
                    <Stepper
                      value={entry.minutesPerWeek ?? DEFAULT_STRETCH_MINUTES}
                      step={5}
                      label="Flexibility & Mobility: Ziel in Minuten pro Woche"
                      onChange={(v) => save(profile.map((p) => (p.sport === m.id ? { ...p, minutesPerWeek: Math.max(5, Math.round(v)) } : p)))}
                    />
                  </div>
                  <div className="pt-1 text-xs text-gedimmt">Optional dazu: Einheiten pro Woche (0 = kein Einheitenziel)</div>
                  <div className="flex">
                    <Stepper
                      value={entry.sessionsPerWeek ?? 0}
                      step={1}
                      label={`${m.name}: Einheiten pro Woche`}
                      onChange={(v) => save(profile.map((p) => (p.sport === m.id ? { ...p, sessionsPerWeek: Math.min(14, Math.max(0, Math.round(v))) } : p)))}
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
                  {!compact && (
                    <Link to={`/sportprofil/${m.id}`} className="taste w-full">
                      Kalorien- und Belastungswerte ansehen und anpassen
                    </Link>
                  )}
                </div>
              )}
              {entry && !compact && m.templates.length > 0 && (
                <div className="border-t border-rand p-4">
                  <Link to="/standardplan" className="taste w-full">
                    Workouts im Standardplan einplanen
                  </Link>
                </div>
              )}
                </>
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
  )
}

/** Equipment zu Hause ankreuzen. `nested`: steht unter einer eigenen Überschrift (Profil, einfache Ansicht), der Titel ist dann kleiner. */
export function GearSection({ settings, nested = false }: { settings: Settings; nested?: boolean }) {
  const simple = useSimple()
  const grouped = new Set(GEAR_GROUPS.flatMap((g) => g.ids))
  const groups = simple
    ? [...GEAR_GROUPS.map((g) => ({ title: g.title, items: GEAR.filter((x) => g.ids.includes(x.id)) })), { title: 'Weiteres', items: GEAR.filter((x) => !grouped.has(x.id)) }].filter((g) => g.items.length > 0)
    : [{ title: '', items: [...GEAR] }]
  const chosen = settings.homeGear?.length ?? 0
  return (
      <section className="space-y-3">
        {nested ? <h3 className="pt-2 text-base font-semibold">Equipment zu Hause</h3> : <h2 className="ueberschrift">Equipment zu Hause</h2>}
        <p className="text-sm text-gedimmt">
          Was hast du zu Hause? Danach richtet sich, welche Übungen dir für Home-Workouts und als Ersatz angeboten werden. Stuhl, Tisch, Tür
          und Handtuch setzt die App voraus. Im Gym steht immer alles zur Wahl.
        </p>
        {simple && settings.homeGear && (
          <p className="text-sm tabular-nums text-gedimmt">
            {chosen} von {GEAR.length} gewählt
          </p>
        )}
        {groups.map((group) => (
        <div key={group.title} className="space-y-2">
        {group.title && (nested ? <h4 className="text-sm font-semibold text-gedimmt">{group.title}</h4> : <h3 className="text-sm font-semibold">{group.title}</h3>)}
        <div className="karte divide-y divide-rand">
          {group.items.map((g) => {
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
        </div>
        ))}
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
  )
}
