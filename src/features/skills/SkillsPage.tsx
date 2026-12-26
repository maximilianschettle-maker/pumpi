import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, Check, ChevronRight, Pencil, Plus, Target, X } from 'lucide-react'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { useExerciseMap, useProfile, useSettings, useTemplates } from '../../db/hooks.ts'
import { estimateMinutes } from '../../engine/duration.ts'
import { db } from '../../db/schema.ts'
import { addSkill, removeSkill, setSkillStage } from '../../db/skills.ts'
import { flexMinutes } from '../../engine/flex.ts'
import { visibleGoals } from '../../engine/flexGoals.ts'
import { inSeedOrder } from '../../sports/flex.ts'
import { FLEX_GOALS } from '../../sports/goals.ts'
import { lastPerformance } from '../../engine/progression.ts'
import { SETS_FOR_NEXT_STAGE, type Skill, activeSkills, currentStage, mySkills, skillLibrary, stageReady } from '../../sports/skills.ts'
import type { Exercise, WorkoutTemplate } from '../../types.ts'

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

      {!hasLibrary && <p className="karte p-4 text-sm text-gedimmt">Keine deiner Sportarten bringt Skills mit.</p>}
      {hasLibrary && skills.length === 0 && <p className="karte p-4 text-sm text-gedimmt">Du übst gerade keinen Skill. Such dir unten einen aus der Bibliothek aus.</p>}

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
                <button type="button" className="min-h-11 w-full text-sm text-gedimmt underline" onClick={() => void removeSkill(db, skill)}>
                  Nicht mehr üben
                </button>
              </div>
            </div>
          </section>
        )
      })}

      {hasLibrary && (
        <div className="space-y-2">
          <button type="button" className="taste-akzent flex w-full items-center justify-center gap-2" disabled={groups.length === 0} onClick={() => setLibrary(true)}>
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
              <li key={t.id} className="karte flex items-center">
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
          <Link to="/beweglichkeit" className="karte flex min-h-14 items-center gap-3 px-4 py-3 active:opacity-70">
        <Target size={20} className="shrink-0 text-akzent" aria-hidden />
        <div className="min-w-0 flex-1">
          <div className="font-medium">Ziele &amp; Messwerte</div>
          <div className="mt-0.5 text-xs text-gedimmt">{visibleGoals(FLEX_GOALS, profile).filter((g) => g.group === 'calisthenics').map((g) => g.name).join(', ') || 'Ziel wählen, messen, Fortschritt sehen.'}</div>
        </div>
        <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
          </Link>
        </section>
      )}

      {library && <SkillLibrary groups={groups} exercises={exercises} stored={settings.skillStages} templates={data.templates} onClose={() => setLibrary(false)} />}
    </div>
  )
}

/** Bibliothek: Skills nach Schwierigkeit; ein Tipp zeigt die Leiter und fragt, auf welcher Stufe man einsteigt. */
function SkillLibrary({
  groups,
  exercises,
  stored,
  templates,
  onClose,
}: {
  groups: ReturnType<typeof skillLibrary>
  exercises: Map<string, Exercise>
  stored: Record<string, number> | undefined
  templates: WorkoutTemplate[]
  onClose: () => void
}) {
  const [picked, setPicked] = useState<{ skill: Skill; index: number }>()
  const unitOf = (id: string) => (exercises.get(id)?.unit === 'seconds' ? 'Sek.' : 'Wdh')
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
                      <div className="min-w-0 flex-1">
                        <div className="font-medium">{skill.name}</div>
                        <div className="mt-0.5 text-xs text-gedimmt">{skill.about}</div>
                        <div className="mt-1 text-xs text-gedimmt">{skill.stages.length} Stufen</div>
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
            <div className="space-y-2">
              <h2 className="ueberschrift">Wo steigst du ein?</h2>
              <p className="text-xs text-gedimmt">Im Zweifel unten anfangen. Du kannst später jederzeit auf- oder absteigen.</p>
              <div className="karte divide-y divide-rand" role="radiogroup" aria-label="Stufe zum Einstieg">
                {picked.skill.stages.map((s, i) => (
                  <button
                    key={s.exerciseId}
                    type="button"
                    role="radio"
                    aria-checked={i === picked.index}
                    className={`flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm ${i === picked.index ? 'font-semibold' : 'text-gedimmt'}`}
                    onClick={() => setPicked({ ...picked, index: i })}
                  >
                    <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs ${i === picked.index ? 'border-akzent bg-akzent text-grund' : 'border-rand'}`}>
                      {i === picked.index ? <Check size={14} aria-hidden /> : i + 1}
                    </span>
                    <span className="min-w-0 flex-1">{exercises.get(s.exerciseId)?.name ?? s.exerciseId}</span>
                    {s.goal && (
                      <span className="shrink-0 text-xs font-normal tabular-nums text-gedimmt">
                        Ziel {s.goal} {unitOf(s.exerciseId)}
                      </span>
                    )}
                  </button>
                ))}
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
