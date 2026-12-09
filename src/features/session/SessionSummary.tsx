import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useExerciseMap, useProfile } from '../../db/hooks.ts'
import { STRETCH_POSITION_BY_ID } from '../../sports/stretching.ts'
import { db } from '../../db/schema.ts'
import { deleteSession } from '../../db/sessions.ts'
import { formatKg } from '../../engine/progression.ts'
import { sessionMinutes } from '../../engine/sessionStats.ts'
import { heldSeconds, minutesText } from '../../engine/stretch.ts'
import { MUSCLE_SHORT } from '../../seed/exercises.ts'
import type { Session, SetLog } from '../../types.ts'
import { LOCATION_LABEL, setsLabel } from '../../ui/labels.ts'

function setText(l: SetLog, seconds: boolean): string {
  const reps = `${l.reps}${seconds ? ' Sek.' : ''}`
  const base = l.weightKg > 0 ? `${formatKg(l.weightKg)} kg × ${reps}` : `${reps}${seconds ? '' : ' Wdh'}`
  return l.rir === undefined ? base : `${base} (RIR ${l.rir === 3 ? '3+' : l.rir})`
}

/** Ansicht eines beendeten oder abgebrochenen Trainings. */
export default function SessionSummary({ session }: { session: Session }) {
  const navigate = useNavigate()
  const exercises = useExerciseMap()
  const logs = useLiveQuery(() => db.setLogs.where('sessionId').equals(session.id).toArray(), [session.id])
  const [confirmDelete, setConfirmDelete] = useState(false)
  const stretching = useProfile()?.some((p) => p.sport === 'stretching')

  if (!exercises || !logs) return null

  const skipped = new Set(session.skippedExerciseIds ?? [])
  const date = new Date(session.startedAt).toLocaleString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })

  return (
    <div className="space-y-5">
      <div>
        <Link to="/" className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-gedimmt">
          <ArrowLeft size={18} aria-hidden /> Start
        </Link>
        <h1 className="text-2xl font-bold">{session.templateName ?? 'Freies Workout'}</h1>
        <p className="mt-1 text-sm text-gedimmt">{date}</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {!session.activity && <span className="chip">{LOCATION_LABEL[session.location]}</span>}
          {!session.stretch && <span className="chip">{sessionMinutes(session)} Min.</span>}
          {session.stretch ? (
            <span className="chip">{minutesText(heldSeconds(session.stretch))} Min. gehalten</span>
          ) : session.activity ? (
            <span className="chip">Anstrengung {session.activity.effort} von 5</span>
          ) : (
            <span className="chip">{setsLabel(logs.length)}</span>
          )}
          {session.status === 'aborted' && <span className="chip text-gelb">Abgebrochen</span>}
          {session.backfilled && <span className="chip">Nachgetragen</span>}
          {session.isDeload && <span className="chip">Deload</span>}
        </div>
      </div>

      {session.stretch && (
        <ul className="karte divide-y divide-rand">
          {session.stretch.map((h) => (
            <li key={h.positionId} className="flex justify-between gap-3 px-4 py-3">
              <span className="font-medium">{STRETCH_POSITION_BY_ID.get(h.positionId)?.name ?? h.positionId}</span>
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
      {session.activity && !session.stretch && (
        <p className="karte p-4 text-sm text-gedimmt">
          Als Belastung gezählt: {logs.length} Satz-Äquivalente für {exercises.get(logs[0]?.exerciseId)?.primaryMuscles.map((m) => MUSCLE_SHORT[m]).join(', ')}{' '}
          (Schätzwert aus Dauer und Anstrengung). Sie fließen in Erholung, Heatmap und Wochenplan ein.
        </p>
      )}
      <ul className={`karte divide-y divide-rand ${session.activity ? 'hidden' : ''}`}>
        {session.plannedExercises.map((p) => {
          const ex = exercises.get(p.exerciseId)
          const sets = logs.filter((l) => l.exerciseId === p.exerciseId).sort((a, b) => a.setNumber - b.setNumber)
          const original = p.substitutedFrom ? exercises.get(p.substitutedFrom) : undefined
          return (
            <li key={p.exerciseId} className="px-4 py-3">
              <div className="font-medium">{ex?.name ?? p.name}</div>
              {original && <div className="text-xs text-gedimmt">statt {original.name}</div>}
              <div className={`mt-0.5 text-sm tabular-nums ${sets.length ? '' : 'text-gedimmt'}`}>
                {sets.length ? sets.map((l) => setText(l, ex?.unit === 'seconds')).join(' · ') : skipped.has(p.exerciseId) ? 'Übersprungen' : 'Nicht gemacht'}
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

      {confirmDelete ? (
        <div className="karte space-y-3 p-3">
          <p className="text-sm text-gedimmt">{session.stretch ? 'Die Dehn-Runde wird endgültig gelöscht.' : session.activity ? 'Die Einheit wird endgültig gelöscht.' : `Das Training und seine ${logs.length} Sätze werden endgültig gelöscht.`}</p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              className="taste-gefahr"
              onClick={async () => {
                await deleteSession(db, session.id)
                navigate('/', { replace: true })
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
