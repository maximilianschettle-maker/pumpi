import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, ShieldAlert, Timer } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useExerciseMap, useProfile, useSettings } from '../../db/hooks.ts'
import { db } from '../../db/schema.ts'
import { removeSkill, setSkillStage } from '../../db/skills.ts'
import { lastPerformance } from '../../engine/progression.ts'
import { SETS_FOR_NEXT_STAGE, currentStage, mySkills, stageReady } from '../../sports/skills.ts'
import { SkillGuideView, SkillLadder } from './SkillGuide.tsx'
import { FocusCard, useSimple } from '../../ui/simple.tsx'
import { cancelBeep, scheduleBeeps } from '../../ui/beep.ts'
import Stopwatch from '../session/Stopwatch.tsx'

/** Sekunden Vorlauf, um in die Position zu kommen, bevor die Stoppuhr läuft (wie im Training) */
const CLOCK_LEAD = 3

/** Ein Skill, den man übt, ausführlich: die ganze Leiter, die Anleitung, auf- und absteigen. */
export default function SkillPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const profile = useProfile()
  const settings = useSettings()
  const exercises = useExerciseMap()
  const simple = useSimple()
  // Stoppuhr zum Üben einer Halte-Stufe: läuft nur auf dieser Seite, trägt nichts ein
  const [clock, setClock] = useState<{ startAt: number; target: number } | null>(null)
  const [stopped, setStopped] = useState<number | null>(null)
  // wer die Seite mit laufender Uhr verlässt, nimmt die geplanten Töne mit
  useEffect(() => {
    if (!clock) return
    return () => cancelBeep()
  }, [clock])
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
  const goalText = stage.goal ? `${SETS_FOR_NEXT_STAGE} Sätze mit ${stage.goal} ${unit}${unit.endsWith('.') ? '' : '.'}` : undefined
  const timed = exercises.get(stage.exerciseId)?.unit === 'seconds'
  // Ziel der Uhr: die Vorgabe für den Aufstieg, auf der letzten Stufe die beste Zeit vom letzten Mal
  const clockTarget = stage.goal ?? Math.max(10, ...last.map((l) => l.reps))
  const closeClock = () => {
    cancelBeep()
    setClock(null)
  }
  const stopwatch = timed && (
    <>
      {!clock && (
        <button
          type="button"
          className={simple ? 'taste-fokus-neben mt-4 w-full' : 'taste w-full'}
          onClick={() => {
            setStopped(null)
            if (settings.restSound !== false) scheduleBeeps([CLOCK_LEAD, CLOCK_LEAD + clockTarget])
            setClock({ startAt: Date.now() + CLOCK_LEAD * 1000, target: clockTarget })
          }}
        >
          <Timer size={18} aria-hidden /> Stoppuhr starten
        </button>
      )}
      {stopped !== null && !clock && (
        <p className="mt-2 text-sm tabular-nums" role="status">
          Gehalten: {stopped} Sek.{stopped >= clockTarget && stage.goal ? ' Ziel erreicht.' : ''} Für den Aufstieg zählen die Sätze aus dem Workout.
        </p>
      )}
      {clock && (
        <Stopwatch
          key={clock.startAt}
          label={exercises.get(stage.exerciseId)?.name ?? stage.exerciseId}
          startAt={clock.startAt}
          target={clock.target}
          mode="hold"
          onDone={(seconds) => {
            closeClock()
            setStopped(seconds)
          }}
          onCancel={closeClock}
        />
      )}
    </>
  )
  const remove = (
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
  )
  if (simple)
    return (
      <div className="space-y-4">
        <div>
          {back}
          <h1 className="text-2xl font-bold">{skill.name}</h1>
          <p className="mt-2 text-sm text-gedimmt">{skill.about}</p>
        </div>

        <FocusCard label={`Stufe ${index + 1} von ${skill.stages.length}`} title={exercises.get(stage.exerciseId)?.name ?? stage.exerciseId}>
          <div className="mt-3 flex gap-1" aria-hidden>
            {skill.stages.map((s, i) => (
              <span key={s.exerciseId} className={`h-1.5 flex-1 rounded-full ${i <= index ? 'balken-voll' : 'balken-spur'} ${i < index ? 'opacity-60' : ''}`} />
            ))}
          </div>
          <p className="mt-3 text-sm">{goalText ? `Ziel für den Aufstieg: ${goalText}` : 'Das ist die letzte Stufe: der Skill selbst.'}</p>
          <p className="mt-1 text-sm tabular-nums">{last.length ? `Zuletzt: ${last.map((l) => l.reps).join(' · ')} ${unit}` : 'Noch nicht geloggt.'}</p>
          {ready && <p className="mt-2 text-sm font-semibold">Ziel geschafft. Du kannst aufsteigen.</p>}
          {stopwatch}
          {index < skill.stages.length - 1 && (
            <button type="button" className={`${ready ? 'taste-dunkel' : 'taste-fokus-neben'} mt-4 w-full`} onClick={() => void setSkillStage(db, skill, index + 1)}>
              Aufsteigen
            </button>
          )}
        </FocusCard>
        {!planned && <p className="karte p-4 text-sm text-gedimmt">Diese Übung steht gerade in keinem Workout. Füge sie unter „Plan" einem Workout hinzu.</p>}

        {skill.guide?.caution && (
          <p className="flex gap-2 rounded-2xl border border-gelb/40 bg-gelb/10 p-3 text-sm">
            <ShieldAlert size={18} className="mt-0.5 shrink-0 text-gelb" aria-hidden />
            <span>{skill.guide.caution}</span>
          </p>
        )}

        <section className="space-y-2">
          <h2 className="ueberschrift">Die Leiter</h2>
          <p className="text-xs text-gedimmt">Tipp auf eine Stufe: dann siehst du Zeichnung und Anleitung.</p>
          <div className="karte overflow-hidden">
            <SkillLadder skill={skill} exercises={exercises} current={index} />
            <SkillGuideView skill={skill} />
          </div>
        </section>

        <div className="space-y-1">
          <button type="button" className="taste w-full text-gedimmt" disabled={index === 0} onClick={() => void setSkillStage(db, skill, index - 1)}>
            Eine Stufe zurück
          </button>
          {remove}
        </div>
      </div>
    )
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
          {stopwatch && <div>{stopwatch}</div>}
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
