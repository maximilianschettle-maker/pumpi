import { ChevronDown, ChevronRight, Heart, Pencil, Plus, SlidersHorizontal } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { useExerciseMap, useProfile, useSettings, useTargets, useTemplates } from '../../db/hooks.ts'
import { db } from '../../db/schema.ts'
import { MODULE_BY_ID } from '../../sports/index.ts'
import { toEntries } from './standardEntries.ts'
import { estimateMinutes } from '../../engine/duration.ts'
import { ampel, templateVolume } from '../../engine/volume.ts'
import { MUSCLE_SHORT } from '../../seed/exercises.ts'
import type { Exercise, Location, MuscleId, WorkoutTemplate } from '../../types.ts'
import { LOCATION_LABEL, WEEKDAY_SHORT, formatSets, slotLabel } from '../../ui/labels.ts'
import VolumeBars from '../../ui/VolumeBars.tsx'
import PlanSliders from './PlanSliders.tsx'
import TermInfo from '../../ui/Term.tsx'
import { SportStripe } from '../../ui/simple.tsx'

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
  const profile = useProfile()
  // mit Kraft und Calisthenics im Profil stehen die Calisthenics-Workouts unter Start → Calisthenics, nicht hier
  const caliApart = !!profile?.some((p) => p.sport === 'kraft') && !!profile?.some((p) => p.sport === 'calisthenics')
  // die Bibliothek zeigt immer nur einen Ort: halb so lang und passend zu dem, was man gerade sucht
  const [place, setPlace] = useState<Location>('gym')
  // Volumenplan mit Reglern statt Balken: formt die Workouts des Standardplans
  const [sliders, setSliders] = useState(false)
  const stored = useLiveQuery(async () => (await db.availabilityTemplates.toArray()).find((a) => a.isDefault)?.slots ?? [], [])

  const standard = useMemo(
    () => (templates ?? []).filter((t) => t.isStandard).sort((a, b) => (a.standardPos ?? 9) - (b.standardPos ?? 9)),
    [templates],
  )
  const library = useMemo(
    () =>
      (templates ?? [])
        .filter((t) => !t.isStandard && !(caliApart && t.sport === 'calisthenics'))
        .sort((a, b) => Number(b.preference === 'gern') - Number(a.preference === 'gern') || a.name.localeCompare(b.name, 'de')),
    [templates, caliApart],
  )
  const week = useMemo(
    () => (exercises && targets ? templateVolume(standard, exercises, targets) : undefined),
    [standard, exercises, targets],
  )

  if (!exercises || !templates || !targets || !week || !stored || !settings) return null
  const factor = settings.durationFactor ?? 1
  const simple = settings.simpleView === true
  // die ganze Standardwoche: feste Workouts, freie Trainings und andere Sportarten
  const entries = toEntries(stored, templates, !!settings.standardCustom)

  // Muskeln ohne eigenes Ziel werden nur mitgezählt und angezeigt.
  const withTarget = new Set(targets.flatMap((t) => t.muscles))
  const noTarget = (Object.entries(week.muscles) as [MuscleId, number][]).filter(([m]) => !withTarget.has(m))
  // Zeit je Workout: der längste Termin, an dem es in der Standardwoche steht
  const slotMinutes = new Map<string, number>()
  for (const e of entries) if (e.templateId) slotMinutes.set(e.templateId, Math.max(slotMinutes.get(e.templateId) ?? 0, e.minutes))
  const sliderPanel = <PlanSliders standardIds={standard.map((t) => t.id)} slotMinutes={slotMinutes} targets={targets} exercises={exercises} settings={settings} onClose={() => setSliders(false)} />
  const sliderButton = standard.length > 0 && (
    <button type="button" className="taste w-full" onClick={() => setSliders(true)}>
      <SlidersHorizontal size={16} aria-hidden /> Plan mit Reglern anpassen
    </button>
  )

  // Einfache Ansicht „Warm & Focused": die Standardwoche zuerst, dann geplantes Volumen, dann die Workouts.
  if (simple && entries.length > 0) {
    const low = targets.filter((t) => t.minimum > 0 && ampel(week.groups[t.id] ?? 0, t) === 'rot')
    const shown = library.filter((t) => t.location === place)
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">Plan</h1>

        <section className="space-y-3">
          <h2 className="ueberschrift">Deine Standardwoche</h2>
          <ul className="karte divide-y divide-white/10 px-4">
            {[1, 2, 3, 4, 5, 6, 7].map((day) => {
              const dayEntries = entries.filter((e) => e.weekday === day)
              return (
                <li key={day} className="flex gap-3 py-2">
                  <span className={`w-8 shrink-0 pt-3 text-sm font-semibold ${dayEntries.length === 0 ? 'text-gedimmt' : ''}`}>{WEEKDAY_SHORT[day]}</span>
                  {dayEntries.length === 0 ? (
                    <span className="flex min-h-11 items-center text-sm text-gedimmt">Kein Training</span>
                  ) : (
                    <ul className="min-w-0 flex-1">
                      {dayEntries.map((e) => {
                        const module = e.sport ? MODULE_BY_ID.get(e.sport) : undefined
                        const template = templates.find((t) => t.id === e.templateId)
                        const sport = e.sport || template?.sport || (e.kind === 'calisthenics' ? 'calisthenics' : 'kraft')
                        return (
                          <li key={e.key}>
                            <Link to={template ? `/vorlage/${template.id}` : '/standardplan'} className="flex min-h-11 items-center gap-3 py-1.5 active:opacity-70">
                              <SportStripe sport={sport} />
                              <span className="min-w-0 flex-1">
                                <span className="block break-words font-semibold leading-snug">{module ? module.name : template ? template.name : 'Training, die App wählt'}</span>
                                <span className="block text-xs text-gedimmt">
                                  {e.time}
                                  {module
                                    ? ` · ${e.minutes} Min.`
                                    : template
                                      ? ` · ${LOCATION_LABEL[template.location]} · ca. ${estimateMinutes(template, exercises, factor)} Min. · ${template.exercises.length} Übungen`
                                      : ` · ${LOCATION_LABEL[e.location]} · max. ${e.minutes} Min.`}
                                </span>
                              </span>
                              <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
                            </Link>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </li>
              )
            })}
          </ul>
          <Link to="/standardplan" className="taste-akzent w-full">
            <Pencil size={16} aria-hidden /> Trainingsplan bearbeiten
          </Link>
        </section>

        {low.length > 0 && !sliders && (
          <details className="karte">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 text-sm [&::-webkit-details-marker]:hidden">
              <span>
                Hinweis: {low.length === 1 ? `${low[0].label} liegt` : `${low.length} Muskelgruppen liegen`} im Plan unter dem Minimum
              </span>
              <ChevronDown size={16} className="shrink-0 text-gedimmt" aria-hidden />
            </summary>
            <div className="space-y-1 px-4 pb-4 text-sm text-gedimmt">
              {low.map((t) => (
                <p key={t.id}>
                  {t.label}: {formatSets(week.groups[t.id] ?? 0)} Sätze geplant, Minimum {formatSets(t.minimum)}.
                </p>
              ))}
              <p>Mit den Reglern unten kannst du das anheben. Du musst es nicht.</p>
            </div>
          </details>
        )}

        <section className="space-y-3">
          <h2 className="ueberschrift flex items-center justify-between gap-2">
            Geplantes Wochenvolumen
            <TermInfo term="volumen" className="-my-2 -mr-2" />
          </h2>
          <div className="karte space-y-4 p-4">
            {sliders ? (
              sliderPanel
            ) : (
              <>
                <p className="text-sm text-gedimmt">So viele Sätze bringt dein Standardplan pro Woche. Was du wirklich trainiert hast, steht unter Stats.</p>
                <VolumeBars targets={targets} groups={week.groups} direct={week.direct} />
                <details>
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm text-gedimmt [&::-webkit-details-marker]:hidden">
                    So liest du die Balken
                    <ChevronDown size={16} className="shrink-0" aria-hidden />
                  </summary>
                  <p className="text-xs text-gedimmt">
                    Harte Sätze pro Woche gegen das Ziel. Hauptmuskel zählt 1 Satz, Nebenmuskel 0,5. Dicker Strich = Ziel, dünner Strich = Minimum.
                    {noTarget.length > 0 && ` Ohne eigenes Ziel: ${noTarget.map(([m, sets]) => `${MUSCLE_SHORT[m]} ${formatSets(sets)}`).join(' · ')}.`}
                  </p>
                </details>
                {sliderButton}
                <Link to="/ziele" className="taste w-full">
                  Wochenziele anpassen
                </Link>
              </>
            )}
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="ueberschrift">Meine Workouts</h2>
          <div className="flex rounded-xl bg-hoch p-1" role="group" aria-label="Ort der Workouts">
            {(['gym', 'home'] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setPlace(l)}
                aria-pressed={place === l}
                className={`min-h-11 flex-1 rounded-lg text-sm font-semibold ${place === l ? 'bg-akzent text-grund' : 'text-gedimmt'}`}
              >
                {LOCATION_LABEL[l]} ({library.filter((t) => t.location === l).length})
              </button>
            ))}
          </div>
          {shown.length > 0 ? (
            <ul className="karte divide-y divide-white/10 px-4">
              {shown.map((t) => (
                <li key={t.id}>
                  <Link to={`/vorlage/${t.id}`} className="flex min-h-14 items-center gap-3 py-2.5 active:opacity-70">
                    <SportStripe sport={t.sport ?? 'kraft'} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 font-semibold leading-snug">
                        <span className="break-words">{t.name}</span>
                        {t.preference === 'gern' && <Heart size={14} className="shrink-0 fill-akzent text-akzent" aria-label="Favorit" />}
                      </span>
                      <span className="block text-xs text-gedimmt">
                        ca. {estimateMinutes(t, exercises, factor)} Min. · {t.exercises.length} Übungen
                        {t.preferredSlot && ` · ${slotLabel(t.preferredSlot)}`}
                      </span>
                    </span>
                    <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="karte p-4 text-sm text-gedimmt">Hier gibt es noch kein Workout. Du kannst eines erstellen.</p>
          )}
          <Link to="/workout-neu" className="taste w-full">
            <Plus size={18} aria-hidden /> Workout erstellen
          </Link>
          {caliApart && (
            <Link to="/skills" className="taste w-full">
              Calisthenics-Workouts <ChevronRight size={16} aria-hidden />
            </Link>
          )}
        </section>
      </div>
    )
  }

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

      {simple && entries.length > 0 && (
        <details className="karte">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 text-sm font-semibold [&::-webkit-details-marker]:hidden">
            Wochenvolumen im Standardplan
            <ChevronDown size={16} className="shrink-0 text-gedimmt" aria-hidden />
          </summary>
          {sliders ? (
            <div className="px-4 pb-4">{sliderPanel}</div>
          ) : (
            <div className="space-y-4 px-4 pb-4">
              <VolumeBars targets={targets} groups={week.groups} direct={week.direct} />
              <p className="text-xs text-gedimmt">
                <TermInfo term="volumen" className="float-right -mr-2 -mt-2" />
                Harte Sätze pro Woche gegen das Ziel. Hauptmuskel zählt 1 Satz, Nebenmuskel 0,5. Dicker Strich = Ziel, dünner Strich = Minimum.
                {noTarget.length > 0 && ` Ohne eigenes Ziel: ${noTarget.map(([m, sets]) => `${MUSCLE_SHORT[m]} ${formatSets(sets)}`).join(' · ')}.`}
              </p>
              {sliderButton}
              <Link to="/ziele" className="taste w-full">
                Ziele je Muskelgruppe anpassen
              </Link>
            </div>
          )}
        </details>
      )}

      <section className={entries.length === 0 || simple ? 'hidden' : 'space-y-3'}>
        <h2 className="ueberschrift">Wochenvolumen im Standardplan</h2>
        <div className={sliders ? 'karte p-4' : 'hidden'}>{sliders && !simple && sliderPanel}</div>
        <div className={sliders ? 'hidden' : 'karte p-4'}>
          <VolumeBars targets={targets} groups={week.groups} direct={week.direct} />
          <p className="mt-4 text-xs text-gedimmt">
            Harte Sätze pro Woche gegen das Ziel. Hauptmuskel zählt 1 Satz, Nebenmuskel 0,5. Dicker Strich = Ziel, dünner
            Strich = Minimum.
          </p>
          {noTarget.length > 0 && (
            <p className="mt-2 text-xs text-gedimmt">
              Ohne eigenes Ziel: {noTarget.map(([m, sets]) => `${MUSCLE_SHORT[m]} ${formatSets(sets)}`).join(' · ')}
            </p>
          )}
          {sliderButton && <div className="mt-4">{sliderButton}</div>}
          <Link to="/ziele" className={`taste w-full ${sliderButton ? 'mt-2' : 'mt-4'}`}>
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
        <div className="flex rounded-xl bg-hoch p-1" role="group" aria-label="Ort der Workouts">
          {(['gym', 'home'] as const).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setPlace(l)}
              aria-pressed={place === l}
              className={`min-h-10 flex-1 rounded-lg text-sm font-semibold ${place === l ? 'bg-akzent text-grund' : 'text-gedimmt'}`}
            >
              {LOCATION_LABEL[l]} ({library.filter((t) => t.location === l).length})
            </button>
          ))}
        </div>
        <div className="space-y-2">
          {library
            .filter((t) => t.location === place)
            .map((t) => (
              <TemplateRow key={t.id} template={t} exercises={exercises} factor={factor} />
            ))}
        </div>
        {caliApart && (
          <Link to="/skills" className="taste w-full">
            Calisthenics-Workouts <ChevronRight size={16} aria-hidden />
          </Link>
        )}
      </section>
    </div>
  )
}
