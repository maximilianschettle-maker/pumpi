import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, ChevronRight, Dumbbell, Pencil, Plus, Timer } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useExerciseMap, useNow, useProfile, useSettings } from '../../db/hooks.ts'
import { db } from '../../db/schema.ts'
import { REGION_LABEL, STRETCH_REGIONS, expandRoutine, minutesText, routineSeconds, stretchSummary } from '../../engine/stretch.ts'
import { addDays } from '../../engine/time.ts'
import { flexMinutes } from '../../engine/flex.ts'
import { DEFAULT_STRETCH_MINUTES, STRETCH_POSITION_BY_ID, STRETCH_REGION_BY_ID, STRETCH_ROUTINES } from '../../sports/stretching.ts'

/** Übersicht fürs Dehnen: Stand zum Wochenziel, Regionen, Routinen. */
export default function StretchPage() {
  const now = useNow()
  const profile = useProfile()
  const settings = useSettings()
  const sessions = useLiveQuery(async () => (await db.sessions.toArray()).filter((s) => s.stretch), [])
  const exercises = useExerciseMap()
  const workouts = useLiveQuery(async () => (await db.templates.toArray()).filter((t) => t.sport === 'stretching'), [])
  if (!profile || !sessions) return null
  const custom = settings?.stretchRoutines ?? []

  const goal = profile.find((p) => p.sport === 'stretching')?.minutesPerWeek ?? DEFAULT_STRETCH_MINUTES
  const week = stretchSummary(sessions, STRETCH_REGION_BY_ID, addDays(now, -7), now)
  const minutes = Math.round(week.seconds / 60)

  return (
    <div className="space-y-6">
      <div>
        <Link to="/" className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-gedimmt">
          <ArrowLeft size={18} aria-hidden /> Start
        </Link>
        <h1 className="text-2xl font-bold">Stretching</h1>
      </div>

      <section className="space-y-3">
        <h2 className="ueberschrift">Letzte 7 Tage</h2>
        <div className="karte space-y-3 p-4">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-lg font-semibold tabular-nums">
              {minutes} / {goal} Min.
            </span>
            <span className={`text-sm ${minutes >= goal ? 'text-gruen' : 'text-gedimmt'}`}>{minutes >= goal ? 'Ziel erreicht' : `noch ${goal - minutes} Min.`}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-hoch">
            <div className={`h-full rounded-full ${minutes >= goal ? 'bg-gruen' : 'bg-akzent'}`} style={{ width: `${Math.min(100, goal > 0 ? (minutes / goal) * 100 : 100)}%` }} />
          </div>
          <ul className="space-y-1 text-sm">
            {STRETCH_REGIONS.map((r) => (
              <li key={r} className="flex justify-between gap-3">
                <span>{REGION_LABEL[r]}</span>
                <span className={`tabular-nums ${week.byRegion[r] > 0 ? '' : 'text-gedimmt'}`}>{week.byRegion[r] > 0 ? `${minutesText(week.byRegion[r])} Min.` : 'noch nichts'}</span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-gedimmt">
            Gezählt wird die gehaltene Zeit, bei Übungen nach Wiederholungen eine Schätzung. Das Ziel änderst du im{' '}
            <Link to="/profil" className="underline">
              Profil
            </Link>
            .
          </p>
        </div>
      </section>

      {exercises && workouts && workouts.length > 0 && (
        <section className="space-y-2">
          <h2 className="ueberschrift">Strength &amp; Flexibility</h2>
          <ul className="space-y-2">
            {workouts.map((t) => (
              <li key={t.id}>
                <Link to={`/dehnen/workout/${t.id}`} className="karte flex min-h-14 items-center gap-3 px-4 py-3 active:opacity-70">
                  <Dumbbell size={20} className="shrink-0 text-akzent" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">{t.name}</div>
                    <div className="mt-0.5 text-xs text-gedimmt">
                      ca. {flexMinutes(t, exercises)} Min. · {t.exercises.length} Übungen · Aufwärmen, aktive Beweglichkeit, Kraft und Dehnen in einer Einheit
                    </div>
                  </div>
                  <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-2">
        <h2 className="ueberschrift">Frei</h2>
        <Link to="/dehnen/frei" className="karte flex min-h-14 items-center gap-3 px-4 py-3 active:opacity-70">
          <Timer size={20} className="shrink-0 text-akzent" aria-hidden />
          <div className="min-w-0 flex-1">
            <div className="font-medium">Freies Stretching</div>
            <div className="mt-0.5 text-xs text-gedimmt">Ohne feste Übungen: Stoppuhr laufen lassen oder Minuten nachtragen.</div>
          </div>
          <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
        </Link>
      </section>

      <section className="space-y-2">
        <h2 className="ueberschrift">Eigene Routinen</h2>
        <ul className="space-y-2">
          {custom.map((r) => {
            const steps = expandRoutine(r.positions, STRETCH_POSITION_BY_ID)
            return (
              <li key={r.id} className="karte flex items-stretch">
                <Link to={`/dehnen/${r.id}`} className="flex min-h-14 min-w-0 flex-1 items-center px-4 py-3 active:opacity-70">
                  <div className="min-w-0">
                    <div className="font-medium">{r.name}</div>
                    <div className="mt-0.5 text-xs text-gedimmt">
                      ca. {Math.ceil(routineSeconds(steps) / 60)} Min. · {r.positions.length === 1 ? '1 Position' : `${r.positions.length} Positionen`}
                    </div>
                  </div>
                </Link>
                <Link to={`/dehnen/eigene/${r.id}`} aria-label={`${r.name} bearbeiten`} className="flex w-12 shrink-0 items-center justify-center text-gedimmt active:opacity-70">
                  <Pencil size={18} aria-hidden />
                </Link>
              </li>
            )
          })}
        </ul>
        <Link to="/dehnen/eigene" className="taste w-full">
          <Plus size={18} aria-hidden /> Routine zusammenstellen
        </Link>
      </section>

      <section className="space-y-2">
        <h2 className="ueberschrift">Routinen</h2>
        <ul className="space-y-2">
          {STRETCH_ROUTINES.map((r) => {
            const steps = expandRoutine(r.positions, STRETCH_POSITION_BY_ID)
            return (
              <li key={r.id}>
                <Link to={`/dehnen/${r.id}`} className="karte flex min-h-14 items-center gap-3 px-4 py-3 active:opacity-70">
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">{r.name}</div>
                    <div className="mt-0.5 text-xs text-gedimmt">
                      ca. {Math.ceil(routineSeconds(steps) / 60)} Min. · {r.positions.length} Positionen · {r.summary}
                    </div>
                  </div>
                  <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
                </Link>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
