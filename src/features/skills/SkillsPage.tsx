import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, Check } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useExerciseMap, useProfile, useSettings } from '../../db/hooks.ts'
import { db } from '../../db/schema.ts'
import { setSkillStage } from '../../db/skills.ts'
import { lastPerformance } from '../../engine/progression.ts'
import { SETS_FOR_NEXT_STAGE, activeSkills, currentStage, stageReady } from '../../sports/skills.ts'

/** Skills als Leitern: aktuelle Stufe, Ziel für den Aufstieg, auf- und absteigen. */
export default function SkillsPage() {
  const profile = useProfile()
  const settings = useSettings()
  const exercises = useExerciseMap()
  const data = useLiveQuery(async () => {
    const templates = await db.templates.toArray()
    return { templates, logs: await db.setLogs.toArray() }
  }, [])
  if (!profile || !settings || !exercises || !data) return null

  const skills = activeSkills(profile)
  return (
    <div className="space-y-6">
      <div>
        <Link to="/" className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-gedimmt">
          <ArrowLeft size={18} aria-hidden /> Start
        </Link>
        <h1 className="text-2xl font-bold">Skills</h1>
        <p className="mt-1 text-sm text-gedimmt">
          Jeder Skill ist eine Leiter. In deinen Workouts steht immer die aktuelle Stufe. Schaffst du ihr Ziel in {SETS_FOR_NEXT_STAGE} Sätzen
          einer Einheit, schlägt die App den Aufstieg vor.
        </p>
      </div>

      {skills.length === 0 && <p className="karte p-4 text-sm text-gedimmt">Keine deiner Sportarten bringt Skills mit.</p>}

      {skills.map((skill) => {
        const index = currentStage(skill, settings.skillStages, data.templates)
        const stage = skill.stages[index]
        const ex = exercises.get(stage.exerciseId)
        const unit = ex?.unit === 'seconds' ? 'Sek.' : 'Wdh'
        const last = lastPerformance(data.logs, stage.exerciseId)
        const ready = stageReady(skill, index, data.logs)
        const planned = data.templates.some((t) => t.exercises.some((te) => te.exerciseId === stage.exerciseId))
        return (
          <section key={skill.id} className="space-y-2">
            <h2 className="ueberschrift">
              {skill.name} · Stufe {index + 1} von {skill.stages.length}
            </h2>
            <div className={`karte ${ready ? 'border-gruen' : ''}`}>
              <ol className="divide-y divide-rand">
                {skill.stages.map((s, i) => (
                  <li key={s.exerciseId} className={`flex items-center gap-3 px-4 py-2.5 text-sm ${i === index ? 'font-semibold' : i < index ? 'text-gedimmt' : 'text-gedimmt/70'}`}>
                    <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs ${i === index ? 'border-akzent text-akzent' : 'border-rand'}`}>
                      {i < index ? <Check size={14} aria-hidden /> : i + 1}
                    </span>
                    <span className="min-w-0 flex-1">{exercises.get(s.exerciseId)?.name ?? s.exerciseId}</span>
                    {s.goal && i >= index && (
                      <span className="shrink-0 text-xs font-normal tabular-nums text-gedimmt">
                        {s.goal} {exercises.get(s.exerciseId)?.unit === 'seconds' ? 'Sek.' : 'Wdh'}
                      </span>
                    )}
                  </li>
                ))}
              </ol>
              <div className="space-y-3 border-t border-rand p-4">
                <p className="text-sm">
                  {last.length ? `Zuletzt: ${last.map((l) => l.reps).join(' · ')} ${unit}` : 'Noch nicht geloggt.'}
                  {stage.goal
                    ? ` Ziel für den Aufstieg: ${SETS_FOR_NEXT_STAGE} Sätze mit ${stage.goal} ${unit}${unit.endsWith('.') ? '' : '.'}`
                    : ' Das ist die letzte Stufe.'}
                </p>
                {ready && <p className="text-sm text-gruen">Ziel geschafft. Du kannst aufsteigen.</p>}
                {!planned && <p className="text-xs text-gedimmt">Diese Übung steht gerade in keinem Workout. Füge sie unter „Plan" einem Workout hinzu.</p>}
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" className={ready ? 'taste-akzent' : 'taste'} disabled={index >= skill.stages.length - 1} onClick={() => void setSkillStage(db, skill, index + 1)}>
                    Aufsteigen
                  </button>
                  <button type="button" className="taste text-gedimmt" disabled={index === 0} onClick={() => void setSkillStage(db, skill, index - 1)}>
                    Eine Stufe zurück
                  </button>
                </div>
              </div>
            </div>
          </section>
        )
      })}
    </div>
  )
}
