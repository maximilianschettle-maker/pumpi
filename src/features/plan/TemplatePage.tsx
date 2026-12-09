import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, Play, Star } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useExerciseMap, useHistory, useNow, useSettings, useTargets } from '../../db/hooks.ts'
import { db } from '../../db/schema.ts'
import { startSession } from '../../db/sessions.ts'
import { estimateMinutes } from '../../engine/duration.ts'
import { blockedMuscles, lastLoads, type Blocked } from '../../engine/recovery.ts'
import { GOALS, repMismatches } from '../../engine/goals.ts'
import { groupBySuperset } from '../../engine/superset.ts'
import { formatDayTime, windowStart } from '../../engine/time.ts'
import { loggedVolume, templateVolume } from '../../engine/volume.ts'
import { MUSCLE_SHORT } from '../../seed/exercises.ts'
import type { Exercise, TemplateExercise } from '../../types.ts'
import { LOCATION_LABEL, PREFERENCE_LABEL, slotLabel } from '../../ui/labels.ts'
import VolumeBars from '../../ui/VolumeBars.tsx'

function repText(te: TemplateExercise, ex: Exercise): string {
  if (te.amrap) return `${te.sets}×max`
  return `${te.sets}×${te.repMin}–${te.repMax}${ex.unit === 'seconds' ? ' Sek.' : ''}`
}

export default function TemplatePage() {
  const { id } = useParams()
  const template = useLiveQuery(() => (id ? db.templates.get(id) : undefined), [id])
  const exercises = useExerciseMap()
  const targets = useTargets()
  const settings = useSettings()
  const navigate = useNavigate()
  const now = useNow()
  const history = useHistory(now)
  const running = useLiveQuery(() => db.sessions.where('status').equals('running').first(), [])

  const volume = useMemo(
    () => (template && exercises && targets ? templateVolume([template], exercises, targets) : undefined),
    [template, exercises, targets],
  )

  // Stand der letzten 7 Tage und noch nicht erholte Muskeln, die dieses Workout belasten würde
  const current = useMemo(
    () => (exercises && targets && history ? loggedVolume(history.logs, exercises, targets, windowStart(now), now) : undefined),
    [exercises, targets, history, now],
  )
  const blocked = useMemo(() => {
    if (!template || !exercises || !history || !settings) return []
    const loads = lastLoads(history.logs, exercises, now)
    const byMuscle = new Map<string, Blocked>()
    for (const te of template.exercises) {
      const ex = exercises.get(te.exerciseId)
      if (ex) for (const b of blockedMuscles(ex, loads, settings, now)) byMuscle.set(b.muscle, b)
    }
    return [...byMuscle.values()]
  }, [template, exercises, history, settings, now])

  const mismatches = useMemo(
    () => (template && exercises && targets ? repMismatches(template.exercises, exercises, targets) : []),
    [template, exercises, targets],
  )

  if (!exercises || !targets) return null
  if (!template || !volume) {
    return (
      <div className="space-y-4">
        <Link to="/plan" className="taste">
          <ArrowLeft size={18} /> Plan
        </Link>
        <p className="text-sm text-gedimmt">Diese Vorlage gibt es nicht.</p>
      </div>
    )
  }

  const blocks = groupBySuperset(template.exercises)

  return (
    <div className="space-y-6">
      <div>
        <Link to="/plan" className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-gedimmt">
          <ArrowLeft size={18} aria-hidden /> Plan
        </Link>
        <h1 className="text-2xl font-bold">{template.name}</h1>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <span className="chip">{LOCATION_LABEL[template.location]}</span>
          <span className="chip">ca. {estimateMinutes(template, exercises, settings?.durationFactor ?? 1)} Min.</span>
          {template.preferredSlot && <span className="chip">{slotLabel(template.preferredSlot)}</span>}
          {template.isStandard && <span className="chip">Standardplan</span>}
          <span className="chip">{PREFERENCE_LABEL[template.preference]}</span>
        </div>
        {template.note && <p className="mt-2 text-sm text-gedimmt">{template.note}</p>}
      </div>

      {running ? (
        <Link to={`/training/${running.id}`} className="taste w-full">
          Es läuft schon ein Training: {running.templateName ?? 'Freies Workout'}
        </Link>
      ) : (
        <button
          type="button"
          className="taste-akzent w-full text-base"
          onClick={async () => {
            const session = await startSession(db, template, exercises)
            navigate(`/training/${session.id}`)
          }}
        >
          <Play size={18} className="fill-grund" aria-hidden /> Workout starten
        </button>
      )}

      <section className="space-y-2">
        <h2 className="ueberschrift">Übungen</h2>
        {blocks.map((block, i) => (
          <div key={i} className={`karte overflow-hidden ${block.length > 1 ? 'border-l-4 border-l-akzent' : ''}`}>
            {block.length > 1 && (
              <div className="px-4 pt-2 text-[11px] font-semibold uppercase tracking-wider text-akzent">
                Supersatz {block[0].supersetGroup}
              </div>
            )}
            <ul className="divide-y divide-rand">
              {block.map((te, j) => {
                const ex = exercises.get(te.exerciseId)
                if (!ex) {
                  return (
                    <li key={j} className="px-4 py-3 text-sm text-rot">
                      Unbekannte Übung: {te.exerciseId}
                    </li>
                  )
                }
                return (
                  <li key={j} className="flex items-start justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 font-medium">
                        {ex.name}
                        {ex.isStaple && <Star size={13} className="shrink-0 fill-akzent text-akzent" aria-label="Stammübung" />}
                      </div>
                      <div className="mt-0.5 text-xs text-gedimmt">
                        <span className="text-schrift/80">{ex.primaryMuscles.map((m) => MUSCLE_SHORT[m]).join(', ')}</span>
                        {ex.secondaryMuscles.length > 0 && ` · ${ex.secondaryMuscles.map((m) => MUSCLE_SHORT[m]).join(', ')}`}
                      </div>
                    </div>
                    <span className="shrink-0 whitespace-nowrap text-sm font-semibold tabular-nums">{repText(te, ex)}</span>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
        <p className="flex items-center gap-1 text-xs text-gedimmt">
          <Star size={12} className="fill-akzent text-akzent" aria-hidden /> Stammübung
        </p>
      </section>

      {mismatches.length > 0 && (
        <p className="karte p-4 text-sm text-gedimmt">
          Wiederholungen passen nicht zum Ziel:{' '}
          {mismatches.map((m) => `${exercises.get(m.exerciseId)?.name} (${GOALS[m.goal].label}: ${m.reps[0]}–${m.reps[1]} Wdh)`).join(', ')}.
        </p>
      )}

      {blocked.length > 0 && (
        <p className="karte border-gelb/40 bg-gelb/10 p-4 text-sm">
          Noch nicht erholt: {blocked.map((b) => `${MUSCLE_SHORT[b.muscle]} (ab ${formatDayTime(b.readyAt)})`).join(', ')}.
        </p>
      )}

      <section className="space-y-3">
        <h2 className="ueberschrift">Wochenvolumen mit diesem Workout</h2>
        <div className="karte p-4">
          <VolumeBars targets={targets} groups={current?.groups ?? {}} added={volume.groups} hideEmpty />
          <p className="mt-4 text-xs text-gedimmt">Stand der letzten 7 Tage, in Blau das, was dieses Workout dazubringt.</p>
        </div>
      </section>
    </div>
  )
}
