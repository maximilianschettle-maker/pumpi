import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router-dom'
import { createFlexWorkout } from '../../db/flexGoals.ts'
import { ArrowLeft, ChevronRight, Dumbbell, Pencil, Plus, ShieldAlert, Sparkles, Target, Timer } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useExerciseMap, useNow, useProfile, useSettings } from '../../db/hooks.ts'
import { db } from '../../db/schema.ts'
import { REGION_LABEL, STRETCH_REGIONS, expandRoutine, minutesText, routineSeconds, stretchSummary } from '../../engine/stretch.ts'
import { addDays } from '../../engine/time.ts'
import { flexMinutes } from '../../engine/flex.ts'
import { flexKindOf, inSeedOrder } from '../../sports/flex.ts'
import { FLEX_GOAL_BY_ID } from '../../sports/goals.ts'
import { NO_LOCKS, suggestFlexWorkout } from '../../engine/flexPlan.ts'
import { useBlockedMuscles } from './useBlocked.ts'
import type { TermId } from '../../ui/Term.tsx'
import TermInfo from '../../ui/Term.tsx'
import { DEFAULT_STRETCH_MINUTES, STRETCH_POSITION_BY_ID, STRETCH_REGION_BY_ID, STRETCH_ROUTINES } from '../../sports/stretching.ts'

/** Die Arten von Workouts mit Sätzen; das leichte Stretching (Routinen mit Timer) steht darunter. */
const KINDS: { id: 'aktiv' | 'intensiv'; title: string; term: TermId; line: string }[] = [
  { id: 'aktiv', title: 'Aktive Flexibilität & Compression', term: 'flexAktiv', line: 'Mit Kraft in die Beweglichkeit. Die Sätze zählen ins Wochenvolumen, die Muskeln brauchen danach Erholung.' },
  { id: 'intensiv', title: 'Intensives Flexibilitätstraining', term: 'flexIntensiv', line: 'Längere Workouts mit Aufwärmen, Kraft am Bewegungsende und langen Dehnungen. Zwei bis drei pro Woche reichen.' },
]

/** Zwischenüberschrift eines Workouts in der Liste: eigene Workouts, sonst das Thema. */
const groupOf = (t: { source: string; category?: string }): string => (t.source === 'user' ? ' Eigene Workouts' : (t.category ?? ''))

/** Übersicht von Flexibility & Mobility: Stand zum Wochenziel, Regionen, Workouts nach Art, Routinen. */
export default function StretchPage() {
  const now = useNow()
  const navigate = useNavigate()
  const profile = useProfile()
  const settings = useSettings()
  const sessions = useLiveQuery(async () => (await db.sessions.toArray()).filter((s) => s.stretch), [])
  const exercises = useExerciseMap()
  const blocked = useBlockedMuscles()
  const allSessions = useLiveQuery(() => db.sessions.toArray(), [])
  const workouts = useLiveQuery(async () => (await db.templates.toArray()).filter((t) => t.sport === 'stretching'), [])
  if (!profile || !sessions) return null
  const custom = settings?.stretchRoutines ?? []
  const simple = settings?.simpleView === true
  // Trainingsschwerpunkte: Workouts, die auf die gewählten Ziele hinarbeiten
  const myGoals = (settings?.flexGoals ?? []).flatMap((g) => FLEX_GOAL_BY_ID.get(g) ?? [])
  const focusIds = new Set(myGoals.flatMap((g) => g.workouts))
  const focus = inSeedOrder((workouts ?? []).filter((t) => focusIds.has(t.id)))
  const today = exercises && blocked && allSessions ? suggestFlexWorkout(focus, allSessions, exercises, blocked) : undefined
  const locks = settings?.flexLocks ?? NO_LOCKS
  const lockCount = locks.exercises.length + locks.patterns.length + (locks.noGear?.length ?? 0)
  const sessionGoal = profile.find((p) => p.sport === 'stretching')?.sessionsPerWeek ?? 0

  const goal = profile.find((p) => p.sport === 'stretching')?.minutesPerWeek ?? DEFAULT_STRETCH_MINUTES
  const week = stretchSummary(sessions, STRETCH_REGION_BY_ID, addDays(now, -7), now)
  const minutes = Math.round(week.seconds / 60)

  return (
    <div className="space-y-6">
      <div>
        <Link to="/" className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-gedimmt">
          <ArrowLeft size={18} aria-hidden /> Start
        </Link>
        <h1 className="text-2xl font-bold">Flexibility &amp; Mobility</h1>
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="ueberschrift">Letzte 7 Tage</h2>
          {simple && <TermInfo term="flexGezaehlt" className="-my-2 -mr-2" />}
        </div>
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
          {sessionGoal > 0 && (
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span>
                {week.sessions} / {sessionGoal} {sessionGoal === 1 ? 'Einheit' : 'Einheiten'}
              </span>
              <span className={week.sessions >= sessionGoal ? 'text-gruen' : 'text-gedimmt'}>{week.sessions >= sessionGoal ? 'Ziel erreicht' : `noch ${sessionGoal - week.sessions}`}</span>
            </div>
          )}
          <ul className="space-y-1 text-sm">
            {STRETCH_REGIONS.map((r) => (
              <li key={r} className="flex justify-between gap-3">
                <span>{REGION_LABEL[r]}</span>
                <span className={`tabular-nums ${week.byRegion[r] > 0 ? '' : 'text-gedimmt'}`}>{week.byRegion[r] > 0 ? `${minutesText(week.byRegion[r])} Min.` : 'noch nichts'}</span>
              </li>
            ))}
          </ul>
          <p className={simple ? 'hidden' : 'text-xs text-gedimmt'}>
            Gezählt wird die gehaltene Zeit, bei Übungen nach Wiederholungen eine Schätzung. Die Ziele änderst du im{' '}
            <Link to="/profil" className="underline">
              Profil
            </Link>
            .
          </p>
        </div>
      </section>

      <Link to="/beweglichkeit?gruppe=flexibilitaet" className="karte flex min-h-14 items-center gap-3 px-4 py-3 active:opacity-70">
        <Target size={20} className="shrink-0 text-akzent" aria-hidden />
        <div className="min-w-0 flex-1">
          <div className="font-medium">Ziele &amp; Messwerte</div>
          <div className="mt-0.5 text-xs text-gedimmt">{myGoals.length > 0 ? myGoals.map((g) => g.name).join(', ') : 'Spagat, Pancake, Brücke und mehr: Ziel wählen, messen, Fortschritt sehen.'}</div>
        </div>
        <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
      </Link>

      {exercises && focus.length > 0 && blocked && allSessions && (
        <div className="karte space-y-2 border-akzent/60 p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-akzent">Vorschlag für heute</div>
          {today ? (
            <>
              <div className="font-semibold">{today.name}</div>
              <p className="text-xs text-gedimmt">ca. {flexMinutes(today, exercises)} Min. · passt zu deinen Zielen, war am längsten nicht dran und fordert keine Muskeln, die noch nicht erholt sind.</p>
              <Link to={`/dehnen/workout/${today.id}`} className="taste-akzent w-full">
                Ansehen
              </Link>
            </>
          ) : (
            <p className="text-sm">Die Workouts für deine Ziele fordern heute Muskeln, die noch nicht erholt sind. Heute passt leichtes Stretching besser.</p>
          )}
        </div>
      )}

      <Link to="/dehnen/generator" className="karte flex min-h-14 items-center gap-3 px-4 py-3 active:opacity-70">
        <Sparkles size={20} className="shrink-0 text-akzent" aria-hidden />
        <div className="min-w-0 flex-1">
          <div className="font-medium">Workout zusammenstellen</div>
          <div className="mt-0.5 text-xs text-gedimmt">Nach deinen Zielen und der Zeit, die du heute hast.</div>
        </div>
        <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
      </Link>

      <button
        type="button"
        className="karte flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left active:opacity-70"
        onClick={async () => {
          const t = await createFlexWorkout(db)
          navigate(`/dehnen/editor/${t.id}`)
        }}
      >
        <Plus size={20} className="shrink-0 text-akzent" aria-hidden />
        <div className="min-w-0 flex-1">
          <div className="font-medium">Eigenes Workout bauen</div>
          <div className="mt-0.5 text-xs text-gedimmt">Frei aus allen Übungen, mit Phasen und Sätzen.</div>
        </div>
        <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
      </button>

      {exercises && focus.length > 0 && (
        <section className="space-y-2">
          <h2 className="ueberschrift">Für deine Ziele</h2>
          <ul className="space-y-2">
            {focus.map((t) => (
              <li key={t.id}>
                <Link to={`/dehnen/workout/${t.id}`} className="karte flex min-h-14 items-center gap-3 border-akzent/40 px-4 py-3 active:opacity-70">
                  <Dumbbell size={20} className="shrink-0 text-akzent" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">{t.name}</div>
                    <div className="mt-0.5 text-xs text-gedimmt">
                      ca. {flexMinutes(t, exercises)} Min. · für {myGoals.filter((g) => g.workouts.includes(t.id)).map((g) => g.name).join(', ')}
                    </div>
                  </div>
                  <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {exercises &&
        workouts &&
        KINDS.map((kind) => {
          // eigene Workouts zuerst, dann nach Thema; innerhalb des Themas in der mitgelieferten Reihenfolge
          const list = inSeedOrder(workouts.filter((t) => flexKindOf(t) === kind.id)).sort((x, y) => groupOf(x).localeCompare(groupOf(y), 'de'))
          if (list.length === 0) return null
          return (
            <section key={kind.id} className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="ueberschrift">{kind.title}</h2>
                {simple && <TermInfo term={kind.term} className="-my-2 -mr-2" />}
              </div>
              {!simple && <p className="text-xs text-gedimmt">{kind.line}</p>}
              <ul className="space-y-2">
                {list.map((t, i) => (
                  <li key={t.id}>
                    {groupOf(t) !== (i > 0 ? groupOf(list[i - 1]) : '') && groupOf(t) && <div className="px-1 pb-1 pt-2 text-xs font-semibold text-gedimmt">{groupOf(t)}</div>}
                    <Link to={`/dehnen/workout/${t.id}`} className="karte flex min-h-14 items-center gap-3 px-4 py-3 active:opacity-70">
                      <Dumbbell size={20} className="shrink-0 text-akzent" aria-hidden />
                      <div className="min-w-0 flex-1">
                        <div className="font-medium">{t.name}</div>
                        <div className="mt-0.5 text-xs text-gedimmt">
                          ca. {flexMinutes(t, exercises)} Min. · {t.exercises.length} Übungen
                        </div>
                      </div>
                      <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}

      <div className="flex items-center justify-between gap-2">
        <h2 className="ueberschrift">Leichtes Stretching</h2>
        {simple && <TermInfo term="flexLeicht" className="-my-2 -mr-2" />}
      </div>
      {!simple && <p className="-mt-4 text-xs text-gedimmt">Kurze Dehn-Routinen mit Timer, auch nach dem Krafttraining. Zählt ins Minuten-Ziel, nicht als Trainingsvolumen.</p>}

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

      <Link to="/dehnen/sperren" className="karte flex min-h-14 items-center gap-3 px-4 py-3 active:opacity-70">
        <ShieldAlert size={20} className="shrink-0 text-gedimmt" aria-hidden />
        <div className="min-w-0 flex-1">
          <div className="font-medium">Sperren und Zubehör</div>
          <div className="mt-0.5 text-xs text-gedimmt">{lockCount > 0 ? `${lockCount} aktiv` : 'Übungen oder Bewegungsmuster herausnehmen, fehlendes Zubehör angeben.'}</div>
        </div>
        <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
      </Link>
    </div>
  )
}
