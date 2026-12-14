import { ChevronRight, Heart, Pencil, Plus } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useExerciseMap, useSettings, useTargets, useTemplates } from '../../db/hooks.ts'
import { estimateMinutes } from '../../engine/duration.ts'
import { templateVolume } from '../../engine/volume.ts'
import { MUSCLE_SHORT } from '../../seed/exercises.ts'
import type { Exercise, MuscleId, WorkoutTemplate } from '../../types.ts'
import { LOCATION_LABEL, formatSets, slotLabel } from '../../ui/labels.ts'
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

  if (!exercises || !templates || !targets || !week) return null
  const factor = settings?.durationFactor ?? 1

  // Muskeln ohne eigenes Ziel werden nur mitgezählt und angezeigt.
  const withTarget = new Set(targets.flatMap((t) => t.muscles))
  const noTarget = (Object.entries(week.muscles) as [MuscleId, number][]).filter(([m]) => !withTarget.has(m))

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Plan</h1>

      <section className="space-y-3">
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

      <section className="space-y-3">
        <h2 className="ueberschrift">Standardplan</h2>
        <p className="text-sm text-gedimmt">Deine normale Woche. Du bestimmst, welche Workouts und Sportarten an welchem Tag stehen.</p>
        <Link to="/standardplan" className="taste-rahmen w-full">
          <Pencil size={16} aria-hidden /> Standardplan bearbeiten
        </Link>
        <div className="space-y-2">
          {standard.map((t) => (
            <TemplateRow key={t.id} template={t} exercises={exercises} factor={factor} />
          ))}
          {standard.length === 0 && <p className="karte p-4 text-sm text-gedimmt">Kein festes Workout im Standardplan: Die App wählt an jedem Trainingstermin selbst.</p>}
        </div>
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
