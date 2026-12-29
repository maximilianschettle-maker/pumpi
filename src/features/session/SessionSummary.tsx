import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, Check, Minus, Pencil, Sparkles, Trash2, TrendingDown, TrendingUp, Trophy } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useExerciseMap, useProfile, useSettings, useTargets } from '../../db/hooks.ts'
import { INTENSITY_LABEL, activityBlocks, activityLoad, sportProfile } from '../../engine/sportLoad.ts'
import SportLoad from '../../ui/SportLoad.tsx'
import { STRETCH_POSITION_BY_ID } from '../../sports/stretching.ts'
import { db } from '../../db/schema.ts'
import { deleteSession } from '../../db/sessions.ts'
import { formatKg } from '../../engine/progression.ts'
import { reviewHeadline, reviewSession, tonnage, type Trend } from '../../engine/review.ts'
import { formatDayTime, windowStart } from '../../engine/time.ts'
import { loggedVolume } from '../../engine/volume.ts'
import { sessionMinutes } from '../../engine/sessionStats.ts'
import { heldSeconds, minutesText, positionLabel } from '../../engine/stretch.ts'
import { isFlexSession } from '../../engine/flex.ts'
import { MUSCLE_SHORT } from '../../seed/exercises.ts'
import type { Session, SetLog } from '../../types.ts'
import { LOCATION_LABEL, setsLabel } from '../../ui/labels.ts'
import VolumeBars from '../../ui/VolumeBars.tsx'
import { useSimple } from '../../ui/simple.tsx'

const TREND: Record<Trend, { icon: typeof TrendingUp; color: string; label: string }> = {
  up: { icon: TrendingUp, color: 'text-gruen', label: 'Gesteigert' },
  same: { icon: Minus, color: 'text-gedimmt', label: 'Gehalten' },
  down: { icon: TrendingDown, color: 'text-gelb', label: 'Weniger' },
  first: { icon: Sparkles, color: 'text-akzent', label: 'Neu' },
}

const kgText = (kg: number) => kg.toLocaleString('de-DE')

function setText(l: SetLog, seconds: boolean): string {
  const reps = `${l.reps}${seconds ? ' Sek.' : ''}`
  const base = l.weightKg > 0 ? `${formatKg(l.weightKg)} kg × ${reps}` : `${reps}${seconds ? '' : ' Wdh'}`
  return l.rir === undefined ? base : `${base} (RIR ${l.rir === 3 ? '3+' : l.rir})`
}

/** Ansicht eines beendeten oder abgebrochenen Trainings. */
export default function SessionSummary({ session, onEdit }: { session: Session; onEdit?: () => void }) {
  const navigate = useNavigate()
  // aus dem Kalender geöffnet: der Rückweg führt dorthin
  const back = (useLocation().state as { back?: string } | null)?.back
  const exercises = useExerciseMap()
  const logs = useLiveQuery(() => db.setLogs.where('sessionId').equals(session.id).toArray(), [session.id])
  const [confirmDelete, setConfirmDelete] = useState(false)
  const stretching = useProfile()?.some((p) => p.sport === 'stretching')
  const targets = useTargets()
  const settings = useSettings()
  const simple = useSimple()
  const bodyWeight = useLiveQuery(async () => (await db.bodyWeights.orderBy('date').last()) ?? null, [])
  const weights = useLiveQuery(() => db.bodyWeights.orderBy('date').toArray(), [])
  const strength = !session.activity && !session.stretch
  // Flexibility-Workout: zählt als Stretching, zeigt aber wie ein Training seine Übungen und Sätze
  const flex = isFlexSession(session)
  // Vergleichsdaten fürs Resümee: alle Sätze derselben Übungen, die 7 Tage vor dem Ende und das letzte Mal mit derselben Vorlage
  const context = useLiveQuery(async () => {
    if (!strength) return null
    const ids = [...new Set((await db.setLogs.where('sessionId').equals(session.id).toArray()).map((l) => l.exerciseId))]
    const history = await db.setLogs.where('exerciseId').anyOf(ids).toArray()
    const end = new Date(session.endedAt ?? session.startedAt)
    const window = (await db.setLogs.where('loggedAt').between(windowStart(end).toISOString(), end.toISOString(), true, true).toArray()).filter((l) => l.sessionId !== session.id)
    const previous = session.templateId
      ? (await db.sessions.where('status').equals('completed').toArray())
          .filter((s) => s.templateId === session.templateId && s.startedAt < session.startedAt && !s.isDeload && !s.backfilled)
          .sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1))[0]
      : undefined
    // dieselbe Rechnung wie fürs Resümee: mit dem Körpergewicht, wo man es selbst bewegt
    const body = { exercises: new Map((await db.exercises.toArray()).map((e) => [e.id, e])), weights: await db.bodyWeights.orderBy('date').toArray() }
    const previousKg = previous ? tonnage(await db.setLogs.where('sessionId').equals(previous.id).toArray(), body) : undefined
    return { history, window, end, previousKg, previousDate: previous?.startedAt }
  }, [session.id, session.endedAt, strength])
  const review = useMemo(
    () => (strength && exercises && logs && targets && context && weights ? reviewSession(session, logs, context.history, exercises, targets, weights) : undefined),
    [strength, session, logs, context, exercises, targets, weights],
  )
  const before = useMemo(
    () => (context && exercises && targets ? loggedVolume(context.window, exercises, targets, windowStart(context.end), context.end) : undefined),
    [context, exercises, targets],
  )

  if (!exercises || !logs || bodyWeight === undefined) return null
  const profile = session.activity ? sportProfile(session.sport, settings) : undefined
  const activity = profile ? activityLoad(session.activity!, profile, bodyWeight?.kg) : undefined
  const recovery = profile ? activityBlocks(new Date(session.startedAt), session.activity!, profile, '') : []
  const longest = recovery.length ? recovery.reduce((a, b) => (b.until > a.until ? b : a)) : undefined
  const trendOf = new Map(review?.exercises.map((e) => [e.exerciseId, e]))

  const skipped = new Set(session.skippedExerciseIds ?? [])
  const date = new Date(session.startedAt).toLocaleString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })

  return (
    <div className="space-y-5">
      <div>
        <Link to={back ?? '/'} className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-gedimmt">
          <ArrowLeft size={18} aria-hidden /> {back === '/woche' ? 'Woche' : back ? 'Kalender' : 'Start'}
        </Link>
        <h1 className="text-2xl font-bold">{session.templateName ?? 'Freies Workout'}</h1>
        <p className="mt-1 text-sm text-gedimmt">{date}</p>
        {simple && (!session.activity || flex) && (
          <div className="karte mt-3 p-4">
            <div className={`flex items-center gap-1.5 text-sm font-semibold ${session.status === 'aborted' ? 'text-gelb' : 'text-gruen'}`}>
              {session.status !== 'aborted' && <Check size={16} strokeWidth={3} aria-hidden />}
              {session.status === 'aborted' ? 'Abgebrochen' : 'Geschafft'}
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div>
                <div className="text-3xl font-semibold tabular-nums leading-none">{sessionMinutes(session)}</div>
                <div className="mt-1 text-xs text-gedimmt">Minuten</div>
              </div>
              <div>
                <div className="text-3xl font-semibold tabular-nums leading-none">{logs.length}</div>
                <div className="mt-1 text-xs text-gedimmt">{logs.length === 1 ? 'Satz' : 'Sätze'}</div>
              </div>
              <div>
                <div className="text-3xl font-semibold tabular-nums leading-none">{review ? review.exercises.filter((e) => e.record).length : '–'}</div>
                <div className="mt-1 text-xs text-gedimmt">Bestleistungen</div>
              </div>
            </div>
          </div>
        )}
        <div className="mt-2 flex flex-wrap gap-1.5">
          {!session.activity && <span className="chip">{LOCATION_LABEL[session.location]}</span>}
          {(!session.stretch || flex) && <span className="chip">{sessionMinutes(session)} Min.</span>}
          {session.stretch ? (
            <span className="chip">{minutesText(heldSeconds(session.stretch))} Min. gehalten</span>
          ) : session.activity ? (
            <>
              {activity && <span className="chip">Intensität {INTENSITY_LABEL[activity.intensity]}</span>}
              {session.activity.effort ? <span className="chip">Anstrengung {session.activity.effort} von 5</span> : null}
            </>
          ) : (
            <span className="chip">{setsLabel(logs.length)}</span>
          )}
          {session.warmup && session.warmup.done.length > 0 && <span className="chip">mit Warm-up</span>}
          {session.status === 'aborted' && <span className="chip text-gelb">Abgebrochen</span>}
          {session.backfilled && <span className="chip">Nachgetragen</span>}
          {session.isDeload && <span className="chip">Deload</span>}
        </div>
      </div>

      {review && logs.length > 0 && (
        <section className="space-y-3">
          <h2 className="ueberschrift">Resümee</h2>
          <div className="karte space-y-3 p-4">
            <p className="text-sm">{reviewHeadline(review)}</p>
            {review.comparable && (
              <div className="grid grid-cols-4 gap-2 text-center">
                {(['up', 'same', 'down', 'first'] as const).map((t) => {
                  const Icon = TREND[t].icon
                  return (
                    <div key={t} className="rounded-xl bg-hoch px-1 py-2">
                      <Icon size={16} className={`mx-auto ${TREND[t].color}`} aria-hidden />
                      <div className="mt-1 text-lg font-bold tabular-nums leading-none">{review[t]}</div>
                      <div className="mt-1 text-[11px] text-gedimmt">{TREND[t].label}</div>
                    </div>
                  )
                })}
              </div>
            )}
            {review.volumeKg > 0 && (
              <p className="text-sm text-gedimmt">
                Bewegtes Gewicht: <span className="font-semibold tabular-nums text-schrift">{kgText(review.volumeKg)} kg</span>
                {context?.previousKg !== undefined && context.previousKg > 0 && review.comparable && (
                  <>
                    {' '}
                    (letztes Mal am {new Date(context.previousDate!).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' })}: {kgText(context.previousKg)} kg,{' '}
                    <span className={review.volumeKg >= context.previousKg ? 'text-gruen' : 'text-gelb'}>
                      {review.volumeKg >= context.previousKg ? '+' : '−'}
                      {kgText(Math.abs(review.volumeKg - context.previousKg))} kg
                    </span>
                    )
                  </>
                )}
              </p>
            )}
            {review.bodyKg > 0 && (
              <p className="text-xs text-gedimmt">
                Davon {kgText(review.bodyKg)} kg Körpergewicht, je Übung grob geschätzt: Klimmzüge und Dips zählen ganz, Kniebeugen fast ganz, Liegestütze zu rund zwei Dritteln. Zusatzgewicht kommt obendrauf.
              </p>
            )}
          </div>
          {targets && before && !session.isDeload && (
            <div className="karte p-4">
              <VolumeBars targets={targets} groups={before.groups} added={review.added} hideEmpty />
              <p className="mt-4 text-xs text-gedimmt">
                Einfluss auf dein Wochenvolumen: der Stand der 7 Tage bis zu diesem Training, in Blau das, was es dazugebracht hat. Die Farbe der Zahl zeigt den
                Stand danach.
              </p>
            </div>
          )}
        </section>
      )}

      {session.stretch && !flex && (
        <ul className="karte divide-y divide-rand">
          {session.stretch.map((h) => (
            <li key={h.positionId} className="flex justify-between gap-3 px-4 py-3">
              <span className="font-medium">{positionLabel(h.positionId, STRETCH_POSITION_BY_ID)}</span>
              <span className="shrink-0 text-sm tabular-nums text-gedimmt">{h.seconds} Sek.</span>
            </li>
          ))}
        </ul>
      )}
      {stretching && !session.activity && session.status === 'completed' && logs.length > 0 && (
        <Link to={`/dehnen/nach-${session.id}`} className="taste w-full">
          Passend dazu dehnen (ca. 6 Min.)
        </Link>
      )}
      {activity && profile && (
        <>
          <div className="karte grid grid-cols-2 gap-3 p-4 text-center">
            <div>
              <div className="text-xl font-bold tabular-nums">{activity.kcal ? activity.kcal.active : '–'}</div>
              <div className="text-xs text-gedimmt">kcal aktiv</div>
            </div>
            <div>
              <div className="text-xl font-bold tabular-nums">{activity.kcal ? activity.kcal.total : '–'}</div>
              <div className="text-xs text-gedimmt">kcal gesamt</div>
            </div>
            <p className="col-span-2 text-left text-xs text-gedimmt">
              {activity.kcal
                ? `${activity.met.toString().replace('.', ',')} MET × 3,5 × ${formatKg(activity.weightKg!)} kg ÷ 200 × ${session.activity!.minutes} Min. Aktiv heißt: ohne den Ruheumsatz, den du ohnehin verbrauchst.`
                : 'Für die Kalorien fehlt dein Körpergewicht. Trag es unter Stats → Körpergewicht ein, dann rechnet die App es hier nach.'}
            </p>
          </div>
          <div className="karte space-y-3 p-4">
            <SportLoad muscles={activity.muscles} dimensions={activity.dimensions} full={1} />
            {session.activity!.strained?.length ? (
              <p className="text-xs text-gedimmt">Besonders beansprucht: {session.activity!.strained.map((m) => MUSCLE_SHORT[m]).join(', ')}.</p>
            ) : null}
            <p className="text-xs text-gedimmt">
              Erholung eingeplant: {recovery.length > 0 ? `für ${recovery.length} ${recovery.length === 1 ? 'Muskel' : 'Muskeln'} (Index ab 0,5), am längsten ${MUSCLE_SHORT[longest!.muscle]} bis ${formatDayTime(longest!.until)}` : 'keine, die Belastung war dafür zu gering'}. So lange stuft die App Training für den jeweiligen Muskel herunter.
            </p>
          </div>
        </>
      )}
      <ul className={`karte divide-y divide-rand ${session.activity && !flex ? 'hidden' : ''}`}>
        {session.plannedExercises.map((p) => {
          const ex = exercises.get(p.exerciseId)
          const sets = logs.filter((l) => l.exerciseId === p.exerciseId).sort((a, b) => a.setNumber - b.setNumber)
          const original = p.substitutedFrom ? exercises.get(p.substitutedFrom) : undefined
          const trend = trendOf.get(p.exerciseId)
          const TrendIcon = trend ? TREND[trend.trend].icon : undefined
          return (
            <li key={p.exerciseId} className="px-4 py-3">
              <div className="flex items-center gap-1.5 font-medium">
                {ex?.name ?? p.name}
                {trend?.record && <Trophy size={14} className="shrink-0 text-gelb" aria-label="Bestleistung" />}
              </div>
              {original && <div className="text-xs text-gedimmt">statt {original.name}</div>}
              {trend && TrendIcon && (
                <div className={`mt-0.5 flex items-center gap-1 text-xs ${TREND[trend.trend].color}`}>
                  <TrendIcon size={13} aria-hidden />
                  {trend.text}
                  {trend.record && ' · neue Bestleistung'}
                </div>
              )}
              <div className={`mt-0.5 text-sm tabular-nums ${sets.length ? '' : 'text-gedimmt'}`}>
                {sets.length ? sets.map((l) => setText(l, ex?.unit === 'seconds')).join(' · ') + (ex?.flex?.sides ? ' je Seite' : '') : skipped.has(p.exerciseId) ? 'Übersprungen' : 'Nicht gemacht'}
              </div>
            </li>
          )
        })}
      </ul>

      {session.notes && (
        <section className="space-y-1.5">
          <h2 className="ueberschrift">Notiz</h2>
          <p className="karte whitespace-pre-wrap p-4 text-sm">{session.notes}</p>
        </section>
      )}

      {simple && (
        <Link to={back ?? '/'} className="taste-akzent w-full text-base">
          Fertig
        </Link>
      )}

      {strength && onEdit && (
        <button type="button" className="taste w-full" onClick={onEdit}>
          <Pencil size={16} aria-hidden /> Training bearbeiten
        </button>
      )}

      {confirmDelete ? (
        <div className="karte space-y-3 p-3">
          <p className="text-sm text-gedimmt">{session.stretch ? 'Die Dehn-Runde wird endgültig gelöscht.' : session.activity ? 'Die Einheit wird endgültig gelöscht.' : `Das Training und seine ${logs.length} Sätze werden endgültig gelöscht.`}</p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              className="taste-gefahr"
              onClick={async () => {
                await deleteSession(db, session.id)
                navigate(back ?? '/', { replace: true })
              }}
            >
              Löschen
            </button>
            <button type="button" className="taste" onClick={() => setConfirmDelete(false)}>
              Behalten
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="taste w-full text-gedimmt" onClick={() => setConfirmDelete(true)}>
          <Trash2 size={16} aria-hidden /> Training löschen
        </button>
      )}
    </div>
  )
}
