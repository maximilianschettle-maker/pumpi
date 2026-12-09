import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight, Play } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useExerciseMap, useSettings, useTemplates } from '../../db/hooks.ts'
import { db } from '../../db/schema.ts'
import { startSession } from '../../db/sessions.ts'
import { estimateMinutes } from '../../engine/duration.ts'
import { backupDue, sessionMinutes } from '../../engine/sessionStats.ts'
import type { WorkoutTemplate } from '../../types.ts'
import { LOCATION_LABEL, slotLabel } from '../../ui/labels.ts'

export default function StartPage() {
  const navigate = useNavigate()
  const exercises = useExerciseMap()
  const templates = useTemplates()
  const settings = useSettings()
  const sessions = useLiveQuery(() => db.sessions.orderBy('startedAt').reverse().toArray(), [])
  const setCounts = useLiveQuery(async () => {
    const counts = new Map<string, number>()
    await db.setLogs.each((l) => counts.set(l.sessionId, (counts.get(l.sessionId) ?? 0) + 1))
    return counts
  }, [])

  const standard = useMemo(
    () => (templates ?? []).filter((t) => t.isStandard).sort((a, b) => (a.standardPos ?? 0) - (b.standardPos ?? 0)),
    [templates],
  )

  if (!exercises || !templates || !sessions || !setCounts) return null

  const running = sessions.find((s) => s.status === 'running')
  const past = sessions.filter((s) => s.status !== 'running').slice(0, 10)
  const factor = settings?.durationFactor ?? 1

  async function start(template: WorkoutTemplate) {
    const session = await startSession(db, template, exercises!)
    navigate(`/training/${session.id}`)
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Pumpi</h1>

      {backupDue(sessions, settings?.lastBackupAt) && (
        <Link to="/daten" className="karte flex items-center gap-3 border-gelb/40 bg-gelb/10 p-4 text-sm">
          <span className="flex-1">Seit dem letzten Backup sind 10 Trainings dazugekommen. Jetzt sichern.</span>
          <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
        </Link>
      )}

      {running && (
        <Link to={`/training/${running.id}`} className="karte flex items-center gap-3 border-akzent bg-akzent/10 p-4 active:opacity-70">
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold uppercase tracking-wider text-akzent">Training läuft</div>
            <div className="truncate text-lg font-semibold">{running.templateName ?? 'Freies Workout'}</div>
            <div className="text-xs text-gedimmt">
              seit {sessionMinutes(running)} Min. · {setCounts.get(running.id) ?? 0} Sätze
            </div>
          </div>
          <span className="taste-akzent">Weiter</span>
        </Link>
      )}

      {!running && (
        <section className="space-y-3">
          <h2 className="ueberschrift">Workout starten</h2>
          <div className="space-y-2">
            {standard.map((t) => (
              <div key={t.id} className="karte flex items-center gap-3 py-2 pl-4 pr-2">
                <Link to={`/vorlage/${t.id}`} className="min-w-0 flex-1 py-1">
                  <div className="truncate font-semibold">{t.name}</div>
                  <div className="mt-0.5 text-xs text-gedimmt">
                    {LOCATION_LABEL[t.location]}
                    {t.preferredSlot && ` · ${slotLabel(t.preferredSlot)}`}
                    {` · ca. ${estimateMinutes(t, exercises, factor)} Min.`}
                  </div>
                </Link>
                <button type="button" onClick={() => void start(t)} aria-label={`${t.name} starten`} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-akzent text-grund active:opacity-70">
                  <Play size={20} className="fill-grund" aria-hidden />
                </button>
              </div>
            ))}
          </div>
          <Link to="/plan" className="taste w-full">
            Andere Vorlage wählen
          </Link>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="ueberschrift">Letzte Trainings</h2>
        {past.length === 0 ? (
          <p className="karte p-4 text-sm text-gedimmt">Noch kein Training geloggt. Starte oben dein erstes Workout.</p>
        ) : (
          <ul className="space-y-2">
            {past.map((s) => (
              <li key={s.id}>
                <Link to={`/training/${s.id}`} className="karte flex min-h-14 items-center gap-3 px-4 py-3 active:opacity-70">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{s.templateName ?? 'Freies Workout'}</div>
                    <div className="mt-0.5 text-xs text-gedimmt">
                      {new Date(s.startedAt).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' })} · {sessionMinutes(s)} Min. ·{' '}
                      {setCounts.get(s.id) ?? 0} Sätze
                      {s.status === 'aborted' && ' · abgebrochen'}
                    </div>
                  </div>
                  <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
