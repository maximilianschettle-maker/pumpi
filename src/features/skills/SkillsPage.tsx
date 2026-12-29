import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, ChevronRight, Info, Pencil, Plus, Target, X } from 'lucide-react'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { useExerciseMap, useNow, useProfile, useSettings, useTemplates } from '../../db/hooks.ts'
import { estimateMinutes } from '../../engine/duration.ts'
import { db } from '../../db/schema.ts'
import { addSkill } from '../../db/skills.ts'
import { flexMinutes } from '../../engine/flex.ts'
import { missingHomeGear } from '../../engine/gear.ts'
import { visibleGoals } from '../../engine/flexGoals.ts'
import { inSeedOrder } from '../../sports/flex.ts'
import { FLEX_GOALS } from '../../sports/goals.ts'
import { SkillGuideView, SkillLadder, StageFigure } from './SkillGuide.tsx'
import { SETS_FOR_NEXT_STAGE, type Skill, activeSkills, currentStage, mySkills, skillLibrary, stageReady } from '../../sports/skills.ts'
import type { Exercise, WorkoutTemplate } from '../../types.ts'
import { lastPerformance } from '../../engine/progression.ts'
import { FocusCard, SportStripe, useSimple } from '../../ui/simple.tsx'

/** Ab so vielen Tagen ohne Satz gilt ein Skill in der einfachen Ansicht als „länger nicht geübt". */
const FOCUS_AFTER_DAYS = 7

/** Skills als Leitern: aktuelle Stufe, Ziel für den Aufstieg, auf- und absteigen. */
export default function SkillsPage() {
  const profile = useProfile()
  const settings = useSettings()
  const exercises = useExerciseMap()
  const data = useLiveQuery(async () => {
    const templates = await db.templates.toArray()
    return { templates, logs: await db.setLogs.toArray() }
  }, [])
  const [library, setLibrary] = useState(false)
  const active = useTemplates()
  const simple = useSimple()
  const now = useNow()
  if (!profile || !settings || !exercises || !data || !active) return null
  // alle Calisthenics-Workouts stehen hier, nicht zwischen den Kraft-Workouts
  const caliWorkouts = active.filter((t) => t.sport === 'calisthenics').sort((a, b) => a.name.localeCompare(b.name, 'de'))

  const skills = mySkills(profile, settings.mySkills)
  const groups = skillLibrary(profile, settings.mySkills)
  const hasLibrary = activeSkills(profile).length > 0
  // Workouts aus Flexibility & Mobility, die auch unter einer gewählten Sportart stehen (z. B. Compression & Press)
  const sports = new Set(profile.map((p) => p.sport))
  const shared = inSeedOrder(data.templates.filter((t) => t.sport === 'stretching' && t.sports?.some((s) => sports.has(s))))
  const categories = [...new Set(shared.map((t) => t.category ?? 'Workouts'))]
  // Einfache Ansicht: der Skill, dessen aktuelle Stufe am längsten nicht geloggt wurde. Nur mit mindestens zwei Skills,
  // nur aus Skills, die schon einmal geloggt wurden, und nur, wenn das wirklich eine Weile her ist.
  const focus = (() => {
    if (!simple || skills.length < 2) return undefined
    let pick: { skill: Skill; index: number; days: number } | undefined
    for (const skill of skills) {
      const index = currentStage(skill, settings.skillStages, data.templates)
      const last = lastPerformance(data.logs, skill.stages[index].exerciseId)
      if (last.length === 0) continue
      const days = Math.floor((now.getTime() - new Date(last[0].loggedAt).getTime()) / 86_400_000)
      if (!pick || days > pick.days) pick = { skill, index, days }
    }
    return pick && pick.days >= FOCUS_AFTER_DAYS ? pick : undefined
  })()
  return (
    <div className="space-y-6">
      <div>
        <Link to="/" className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-gedimmt">
          <ArrowLeft size={18} aria-hidden /> Start
        </Link>
        <h1 className="text-2xl font-bold">Skills</h1>
        {simple ? (
          <details className="mt-1 text-sm text-gedimmt">
            <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1 text-akzent [&::-webkit-details-marker]:hidden">
              <Info size={16} aria-hidden /> So funktionieren Skills
            </summary>
            <p>
              Jeder Skill ist eine Leiter aus Übungen, von leicht nach schwer. Du übst immer nur die aktuelle Stufe; sie steht in deinen Workouts. Schaffst du
              ihr Ziel in {SETS_FOR_NEXT_STAGE} Sätzen einer Einheit, schlägt die App den Aufstieg vor. Tipp auf einen Skill: dann siehst du die ganze Leiter mit Zeichnungen und Anleitung.
            </p>
          </details>
        ) : (
        <p className="mt-1 text-sm text-gedimmt">
          Jeder Skill ist eine Leiter aus Übungen, von leicht nach schwer. Du übst immer nur die aktuelle Stufe; sie steht in deinen Workouts. Schaffst du
          ihr Ziel in {SETS_FOR_NEXT_STAGE} Sätzen einer Einheit, schlägt die App den Aufstieg vor. Tipp auf einen Skill: dann siehst du die ganze Leiter mit Zeichnungen und Anleitung.
        </p>
        )}
      </div>

      {focus && (() => {
        const stage = focus.skill.stages[focus.index]
        const ex = exercises.get(stage.exerciseId)
        const unit = ex?.unit === 'seconds' ? 'Sek.' : 'Wdh'
        return (
          <FocusCard label="Länger nicht geübt" title={focus.skill.name}>
            <p className="mt-1 text-sm font-medium">
              Stufe {focus.index + 1} von {focus.skill.stages.length} · {ex?.name ?? stage.exerciseId}
            </p>
            <div className="mt-3 flex gap-1" aria-hidden>
              {focus.skill.stages.map((s, i) => (
                <span key={s.exerciseId} className={`h-1.5 flex-1 rounded-full ${i <= focus.index ? 'balken-voll' : 'balken-spur'} ${i < focus.index ? 'opacity-60' : ''}`} />
              ))}
            </div>
            <p className="mt-3 text-sm">
              Zuletzt vor {focus.days} Tagen geübt, länger her als bei deinen anderen Skills.
              {stage.goal ? ` Ziel: ${SETS_FOR_NEXT_STAGE} Sätze mit ${stage.goal} ${unit}${unit.endsWith('.') ? '' : '.'}` : ''}
            </p>
            <Link to={`/skills/${focus.skill.id}`} className="taste-dunkel mt-4 w-full">
              Skill ansehen
            </Link>
          </FocusCard>
        )
      })()}

      {!hasLibrary && <p className="karte p-4 text-sm text-gedimmt">Keine deiner Sportarten bringt Skills mit.</p>}
      {hasLibrary && skills.length === 0 && <p className="karte p-4 text-sm text-gedimmt">Du übst gerade keinen Skill. Such dir unten einen aus der Bibliothek aus.</p>}

      {skills.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold">Daran arbeitest du gerade</h2>
          <ul className="space-y-3">
      {skills.map((skill) => {
        const index = currentStage(skill, settings.skillStages, data.templates)
        const stage = skill.stages[index]
        const ex = exercises.get(stage.exerciseId)
        const unit = ex?.unit === 'seconds' ? 'Sek.' : 'Wdh'
        const ready = stageReady(skill, index, data.logs)
        const missing = missingHomeGear(skill.stages.map((s) => s.exerciseId), settings.homeGear)
        return (
          <li key={skill.id}>
            {/* Übersicht: großer Name, Bild der aktuellen Stufe, Fortschritt auf der Leiter; die ganze Leiter steht auf der eigenen Seite */}
            <Link to={`/skills/${skill.id}`} className={`karte flex items-center gap-3 p-4 active:opacity-70 ${ready ? 'border-gruen' : ''}`}>
              <StageFigure exerciseId={stage.exerciseId} />
              <div className="min-w-0 flex-1">
                <div className="text-lg font-bold leading-tight">{skill.name}</div>
                <div className="mt-1 text-sm">
                  <span className={`font-medium ${simple ? 'text-blau' : 'text-akzent'}`}>
                    Stufe {index + 1} von {skill.stages.length}
                  </span>
                  <span className="text-gedimmt"> · {ex?.name ?? stage.exerciseId}</span>
                </div>
                <div className="mt-2 flex gap-1" aria-hidden>
                  {skill.stages.map((s, i) => (
                    <span key={s.exerciseId} className={`h-1.5 flex-1 rounded-full ${simple ? (i < index ? 'bg-gruen' : i === index ? 'bg-blau' : 'bg-rand') : i < index ? 'bg-akzent/50' : i === index ? 'bg-akzent' : 'bg-rand'}`} />
                  ))}
                </div>
                <div className={`mt-2 text-xs ${ready ? 'text-gruen' : 'text-gedimmt'}`}>
                  {ready
                    ? 'Ziel geschafft. Du kannst aufsteigen.'
                    : stage.goal
                      ? `Ziel: ${SETS_FOR_NEXT_STAGE} Sätze mit ${stage.goal} ${unit}${unit.endsWith('.') ? '' : '.'}`
                      : 'Letzte Stufe: das ist der Skill.'}
                </div>
                {missing.length > 0 && <div className="mt-1 text-xs text-gelb">Braucht zu Hause: {missing.join(', ')}</div>}
              </div>
              <ChevronRight size={20} className="shrink-0 text-gedimmt" aria-hidden />
            </Link>
          </li>
        )
      })}
          </ul>
        </section>
      )}

      {hasLibrary && (
        <div className="space-y-2">
          <button type="button" className={`${simple && focus ? 'taste' : 'taste-akzent'} flex w-full items-center justify-center gap-2`} disabled={groups.length === 0} onClick={() => setLibrary(true)}>
            <Plus size={18} aria-hidden /> Skill hinzufügen
          </button>
          <p className="text-center text-xs text-gedimmt">
            {groups.length === 0 ? 'Du übst schon alle Skills aus der Bibliothek.' : 'Aus der Bibliothek, sortiert von Anfänger bis Fortgeschritten.'}
          </p>
        </div>
      )}

      {caliWorkouts.length > 0 && (
        <section className="space-y-2">
          <h2 className="ueberschrift">Calisthenics-Workouts</h2>
          <p className="text-xs text-gedimmt">Antippen zeigt das Workout vor dem Start. Dort kannst du ein Warm-up dazunehmen und es für heute anpassen.</p>
          <ul className="space-y-2">
            {caliWorkouts.map((t) => (
              <li key={t.id} className={`karte flex items-center ${simple ? 'overflow-hidden' : ''}`}>
                {simple && <SportStripe sport="calisthenics" className="my-3 ml-3" />}
                {/* führt zur Vorschau vor dem Start: dort gibt es das Warm-up und die Anpassung für heute */}
                <Link to="/start" state={{ template: t }} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 px-4 py-3 active:opacity-70">
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">{t.name}</div>
                    <div className="mt-0.5 text-xs text-gedimmt">
                      ca. {estimateMinutes(t, exercises, settings.durationFactor ?? 1)} Min. · {t.exercises.length} Übungen
                    </div>
                  </div>
                  <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
                </Link>
                <Link to={`/vorlage/${t.id}`} aria-label={`${t.name} dauerhaft bearbeiten`} className="flex h-14 w-12 shrink-0 items-center justify-center border-l border-rand text-gedimmt active:opacity-70">
                  <Pencil size={16} aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {categories.map((category) => (
        <section key={category} className="space-y-2">
          <h2 className="ueberschrift">{category}</h2>
          <ul className="space-y-2">
            {shared
              .filter((t) => (t.category ?? 'Workouts') === category)
              .map((t) => (
                <li key={t.id}>
                  <Link to={`/dehnen/workout/${t.id}`} className="karte flex min-h-14 items-center gap-3 px-4 py-3 active:opacity-70">
                    {simple && <SportStripe sport="calisthenics" className="-ml-1" />}
                    <div className="min-w-0 flex-1">
                      <div className="font-medium">{t.name}</div>
                      <div className="mt-0.5 text-xs text-gedimmt">
                        ca. {flexMinutes(t, exercises)} Min. · {t.exercises.length} Übungen · Kraft für L-Sit, V-Sit und Press
                      </div>
                    </div>
                    <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      ))}

      {visibleGoals(FLEX_GOALS, profile).length > 0 && (
        <section className="space-y-2">
          <h2 className="ueberschrift">Skills mit Messwerten</h2>
          <Link to="/beweglichkeit?gruppe=calisthenics" className="karte flex min-h-14 items-center gap-3 px-4 py-3 active:opacity-70">
        {simple ? <SportStripe sport="calisthenics" className="-ml-1" /> : <Target size={20} className="shrink-0 text-akzent" aria-hidden />}
        <div className="min-w-0 flex-1">
          <div className="font-medium">Ziele &amp; Messwerte</div>
          <div className="mt-0.5 text-xs text-gedimmt">{visibleGoals(FLEX_GOALS, profile).filter((g) => g.group === 'calisthenics').map((g) => g.name).join(', ') || 'Ziel wählen, messen, Fortschritt sehen.'}</div>
        </div>
        <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
          </Link>
        </section>
      )}

      {library && <SkillLibrary groups={groups} exercises={exercises} homeGear={settings.homeGear} stored={settings.skillStages} templates={data.templates} onClose={() => setLibrary(false)} />}
    </div>
  )
}

/** Bibliothek: Skills nach Schwierigkeit; ein Tipp zeigt die Leiter und fragt, auf welcher Stufe man einsteigt. */
function SkillLibrary({
  groups,
  exercises,
  homeGear,
  stored,
  templates,
  onClose,
}: {
  groups: ReturnType<typeof skillLibrary>
  exercises: Map<string, Exercise>
  homeGear: readonly string[] | undefined
  stored: Record<string, number> | undefined
  templates: WorkoutTemplate[]
  onClose: () => void
}) {
  const [picked, setPicked] = useState<{ skill: Skill; index: number }>()
  // was für den Skill zu Hause fehlt; er bleibt wählbar, weil er im Gym geht
  const missing = (skill: Skill) => missingHomeGear(skill.stages.map((s) => s.exerciseId), homeGear)
  return createPortal(
    <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/60" role="dialog" aria-modal="true" aria-label="Skill-Bibliothek" onClick={onClose}>
      <div className="mx-auto flex max-h-[90%] w-full max-w-xl flex-col rounded-t-2xl border-t border-rand bg-grund" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-2 px-4 pt-4">
          <div className="min-w-0">
            {picked ? (
              <button type="button" className="-ml-2 inline-flex min-h-8 items-center gap-1 px-2 text-xs text-gedimmt" onClick={() => setPicked(undefined)}>
                <ArrowLeft size={14} aria-hidden /> Bibliothek
              </button>
            ) : (
              <div className="text-xs text-gedimmt">Von Anfänger bis Fortgeschritten</div>
            )}
            <div className="font-semibold leading-snug">{picked ? picked.skill.name : 'Skill-Bibliothek'}</div>
          </div>
          <button type="button" onClick={onClose} aria-label="Schließen" className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center text-gedimmt">
            <X size={22} aria-hidden />
          </button>
        </div>

        {!picked && (
          <div className="space-y-5 overflow-y-auto px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-3">
            {groups.map(({ level, skills }) => (
              <section key={level.id} className="space-y-2">
                <div>
                  <h2 className="ueberschrift">{level.label}</h2>
                  <p className="text-xs text-gedimmt">{level.hint}</p>
                </div>
                <div className="karte divide-y divide-rand">
                  {skills.map((skill) => (
                    <button
                      key={skill.id}
                      type="button"
                      className="flex w-full items-center gap-3 px-4 py-3 text-left active:opacity-70"
                      onClick={() => setPicked({ skill, index: currentStage(skill, stored, templates) })}
                    >
                      {/* das Ziel der Leiter als Bild */}
                      <StageFigure exerciseId={skill.stages[skill.stages.length - 1].exerciseId} />
                      <div className="min-w-0 flex-1">
                        <div className="font-medium">{skill.name}</div>
                        <div className="mt-0.5 text-xs text-gedimmt">{skill.about}</div>
                        <div className="mt-1 text-xs text-gedimmt">{skill.stages.length} Stufen</div>
                        {missing(skill).length > 0 && <div className="mt-0.5 text-xs text-gelb">Braucht zu Hause: {missing(skill).join(', ')}</div>}
                      </div>
                      <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}

        {picked && (
          <div className="space-y-4 overflow-y-auto px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-3">
            <p className="text-sm text-gedimmt">{picked.skill.about}</p>
            {missing(picked.skill).length > 0 && (
              <p className="karte border-gelb/40 bg-gelb/10 p-3 text-sm">
                Braucht zu Hause: {missing(picked.skill).join(', ')}. Das steht nicht in deinem Equipment, zu Hause fallen diese Stufen aus den Workouts. Im Gym geht der Skill.
              </p>
            )}
            <div className="space-y-2">
              <h2 className="ueberschrift">Wo steigst du ein?</h2>
              <p className="text-xs text-gedimmt">Tipp die Stufe an, mit der du anfängst. Im Zweifel unten: Du kannst später jederzeit auf- oder absteigen.</p>
              <div className="karte">
                <SkillLadder skill={picked.skill} exercises={exercises} picked={picked.index} onPick={(i) => setPicked({ ...picked, index: i })} />
                <SkillGuideView skill={picked.skill} open />
              </div>
            </div>
            <button
              type="button"
              className="taste-akzent w-full"
              onClick={() => {
                void addSkill(db, picked.skill, picked.index)
                onClose()
              }}
            >
              Zu meinen Skills hinzufügen
            </button>
            <p className="text-center text-xs text-gedimmt">Die Übung dieser Stufe kommt in dein Workout „Calisthenics Skills", falls sie noch in keinem Workout steht.</p>
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
