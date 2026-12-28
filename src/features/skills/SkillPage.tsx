import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useExerciseMap, useProfile, useSettings } from '../../db/hooks.ts'
import { db } from '../../db/schema.ts'
import { removeSkill, setSkillStage } from '../../db/skills.ts'
import { lastPerformance } from '../../engine/progression.ts'
import { SETS_FOR_NEXT_STAGE, currentStage, mySkills, stageReady } from '../../sports/skills.ts'
import { SkillGuideView, SkillLadder } from './SkillGuide.tsx'

/** Ein Skill, den man übt, ausführlich: die ganze Leiter, die Anleitung, auf- und absteigen. */
export default function SkillPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const profile = useProfile()
  const settings = useSettings()
  const exercises = useExerciseMap()
  const data = useLiveQuery(async () => ({ templates: await db.templates.toArray(), logs: await db.setLogs.toArray() }), [])
  if (!profile || !settings || !exercises || !data) return null

  const back = (
    <Link to="/skills" className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-gedimmt">
      <ArrowLeft size={18} aria-hidden /> Skills
    </Link>
  )
  const skill = mySkills(profile, settings.mySkills).find((s) => s.id === id)
  if (!skill)
    return (
      <div className="space-y-4">
        {back}
        <p className="karte p-4 text-sm text-gedimmt">Diesen Skill übst du gerade nicht. Du findest ihn in der Bibliothek unter „Skill hinzufügen".</p>
      </div>
    )

  const index = currentStage(skill, settings.skillStages, data.templates)
  const stage = skill.stages[index]
  const unit = exercises.get(stage.exerciseId)?.unit === 'seconds' ? 'Sek.' : 'Wdh'
  const last = lastPerformance(data.logs, stage.exerciseId)
  const ready = stageReady(skill, index, data.logs)
  const planned = data.templates.some((t) => t.exercises.some((te) => te.exerciseId === stage.exerciseId))
  return (
    <div className="space-y-4">
      <div>
        {back}
        <h1 className="text-2xl font-bold">{skill.name}</h1>
        <p className="mt-0.5 text-sm font-medium text-akzent">
          Stufe {index + 1} von {skill.stages.length}
        </p>
        <p className="mt-2 text-sm text-gedimmt">{skill.about}</p>
        <p className="mt-2 text-xs text-gedimmt">Tipp auf eine Stufe: dann siehst du Zeichnung und Anleitung.</p>
      </div>

      <div className={`karte ${ready ? 'border-gruen' : ''}`}>
        <SkillLadder skill={skill} exercises={exercises} current={index} />
        <SkillGuideView skill={skill} />
        <div className="space-y-3 border-t border-rand p-4">
          <p className="text-sm">
            {last.length ? `Zuletzt: ${last.map((l) => l.reps).join(' · ')} ${unit}` : 'Noch nicht geloggt.'}
            {stage.goal ? ` Ziel für den Aufstieg: ${SETS_FOR_NEXT_STAGE} Sätze mit ${stage.goal} ${unit}${unit.endsWith('.') ? '' : '.'}` : ' Das ist die letzte Stufe.'}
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
          <button
            type="button"
            className="min-h-11 w-full text-sm text-gedimmt underline"
            onClick={() => {
              void removeSkill(db, skill)
              navigate('/skills', { replace: true })
            }}
          >
            Nicht mehr üben
          </button>
        </div>
      </div>
    </div>
  )
}
