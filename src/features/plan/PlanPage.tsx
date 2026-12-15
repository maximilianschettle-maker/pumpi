import { ChevronRight, Heart, Pencil, Plus } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { useExerciseMap, useSettings, useTargets, useTemplates } from '../../db/hooks.ts'
import { db } from '../../db/schema.ts'
import { MODULE_BY_ID } from '../../sports/index.ts'
import { toEntries } from './standardEntries.ts'
import { estimateMinutes } from '../../engine/duration.ts'
import { templateVolume } from '../../engine/volume.ts'
import { MUSCLE_SHORT } from '../../seed/exercises.ts'
import type { Exercise, MuscleId, WorkoutTemplate } from '../../types.ts'
import { LOCATION_LABEL, WEEKDAY_SHORT, formatSets, slotLabel } from '../../ui/labels.ts'
import VolumeBars from '../../ui/VolumeBars.tsx'

function TemplateRow({
  template,
  exercises,
  factor,
}: {
  template: WorkoutTemplate
  exercises: Map<string, Exercise>
  factor: number
}) {
  return (
    <Link to={`/vorlage/${template.id}`} className="karte flex min-h-16 items-center gap-3 px-4 py-3 active:opacity-70">
      {template.isStandard && (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-akzent/15 text-sm font-bold text-akzent">
          {template.standardPos}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 truncate font-semibold">
          {template.name}
          {template.preference === 'gern' && <Heart size={14} className="shrink-0 fill-akzent text-akzent" aria-label="Favorit" />}
        </div>
        <div className="mt-0.5 text-xs text-gedimmt">
          {LOCATION_LABEL[template.location]}
          {template.preferredSlot && ` · ${slotLabel(template.preferredSlot)}`}
          {` · ca. ${estimateMinutes(template, exercises, factor)} Min. · ${template.exercises.length} Übungen`}
        </div>
      </div>
      <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
    </Link>
  )
}

export default function PlanPage() {
  const exercises = useExerciseMap()
  const templates = useTemplates()
  const targets = useTargets()
  const settings = useSettings()
  const stored = useLiveQuery(async () => (await db.availabilityTemplates.toArray()).find((a) => a.isDefault)?.slots ?? [], [])

  const standard = useMemo(
    () => (templates ?? []).filter((t) => t.isStandard).sort((a, b) => (a.standardPos ?? 9) - (b.standardPos ?? 9)),
    [templates],
  )
  const library = useMemo(
    () =>
      (templates ?? [])
        .filter((t) => !t.isStandard)
        .sort((a, b) => Number(b.preference === 'gern') - Number(a.preference === 'gern') || a.name.localeCompare(b.name, 'de')),
    [templates],
  )
  const week = useMemo(
    () => (exercises && targets ? templateVolume(standard, exercises, targets) : undefined),
    [standard, exercises, targets],
  )

  if (!exercises || !templates || !targets || !week || !stored || !settings) return null
  const factor = settings.durationFactor ?? 1
  // die ganze Standardwoche: feste Workouts, freie Trainings und andere Sportarten
  const entries = toEntries(stored, templates, !!settings.standardCustom)

  // Muskeln ohne eigenes Ziel werden nur mitgezählt und angezeigt.
  const withTarget = new Set(targets.flatMap((t) => t.muscles))
  const noTarget = (Object.entries(week.muscles) as [MuscleId, number][]).filter(([m]) => !withTarget.has(m))

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Plan</h1>

      {entries.length === 0 && (
        <section className="karte space-y-3 p-4">
          <p className="text-sm">
            Du hast noch keinen Standardplan. Die App schlägt dir auf der Startseite an jedem Tag ein passendes Workout vor. Mit einem Plan
            legst du fest, an welchen Tagen du was machst.
          </p>
          <Link to="/standardplan" className="taste-akzent w-full">
            Woche einrichten
          </Link>
          <Link to="/ziele" className="taste w-full">
            Ziele je Muskelgruppe anpassen
          </Link>
        </section>
      )}

      <section className={entries.length === 0 ? 'hidden' : 'space-y-3'}>
        <h2 className="ueberschrift">Wochenvolumen im Standardplan</h2>
        <div className="karte p-4">
          <VolumeBars targets={targets} groups={week.groups} />
          <p className="mt-4 text-xs text-gedimmt">
            Harte Sätze pro Woche gegen das Ziel. Hauptmuskel zählt 1 Satz, Nebenmuskel 0,5. Dicker Strich = Ziel, dünner
            Strich = Minimum.
          </p>
          {noTarget.length > 0 && (
            <p className="mt-2 text-xs text-gedimmt">
              Ohne eigenes Ziel: {noTarget.map(([m, sets]) => `${MUSCLE_SHORT[m]} ${formatSets(sets)}`).join(' · ')}
            </p>
          )}
          <Link to="/ziele" className="taste mt-4 w-full">
            Ziele je Muskelgruppe anpassen
          </Link>
        </div>
      </section>

      <section className={entries.length === 0 ? 'hidden' : 'space-y-3'}>
        <h2 className="ueberschrift">Standardplan</h2>
        <p className="text-sm text-gedimmt">Deine normale Woche. Du bestimmst, welche Workouts und Sportarten an welchem Tag stehen.</p>
        <Link to="/standardplan" className="taste-rahmen w-full">
          <Pencil size={16} aria-hidden /> Standardplan bearbeiten
        </Link>
        <ul className="space-y-2">
          {entries.map((e) => {
            const module = e.sport ? MODULE_BY_ID.get(e.sport) : undefined
            const template = templates.find((t) => t.id === e.templateId)
            return (
              <li key={e.key}>
                <Link to={template ? `/vorlage/${template.id}` : '/standardplan'} className="karte flex min-h-16 items-center gap-3 px-4 py-3 active:opacity-70">
                  <span className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-2xl bg-hoch text-sm font-bold leading-tight">
                    {WEEKDAY_SHORT[e.weekday]}
                    <span className="text-[10px] font-normal text-gedimmt">{e.time}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{module ? module.name : template ? template.name : 'Training, die App wählt'}</span>
                    <span className="block text-xs text-gedimmt">
                      {module
                        ? `${e.minutes} Min.`
                        : template
                          ? `${LOCATION_LABEL[template.location]} · ca. ${estimateMinutes(template, exercises, factor)} Min. · ${template.exercises.length} Übungen`
                          : `${LOCATION_LABEL[e.location]} · max. ${e.minutes} Min.`}
                    </span>
                  </span>
                  <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
                </Link>
              </li>
            )
          })}
          {entries.length === 0 && <li className="karte p-4 text-sm text-gedimmt">Noch keine Einträge im Standardplan.</li>}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="ueberschrift">Bibliothek</h2>
        <Link to="/workout-neu" className="taste w-full">
          <Plus size={18} aria-hidden /> Neues Workout
        </Link>
        <div className="space-y-2">
          {library.map((t) => (
            <TemplateRow key={t.id} template={t} exercises={exercises} factor={factor} />
          ))}
        </div>
      </section>
    </div>
  )
}
