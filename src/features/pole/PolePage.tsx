import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, ChevronRight, Dumbbell, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useExerciseMap, useSettings } from '../../db/hooks.ts'
import { db } from '../../db/schema.ts'
import { flexMinutes } from '../../engine/flex.ts'
import { POLE_STAGES, bestStage, figuresInWork, recommendedWorkouts } from '../../engine/pole.ts'
import { POLE_FIGURES, POLE_FIGURE_BY_ID } from '../../sports/pole/figures.ts'
import { POLE_WORKOUT_LINKS } from '../../sports/pole/links.ts'
import { POLE_CATEGORIES, POLE_LEVELS, type PoleCategory, type PoleFigure, type PoleLevel } from '../../sports/pole/types.ts'
import type { PoleProgress } from '../../types.ts'
import ExerciseFigure from '../../ui/ExerciseFigure.tsx'

const CATEGORY_LABEL = new Map(POLE_CATEGORIES.map((c) => [c.id, c.label]))
const STAGE_COLOR = ['text-gedimmt', 'text-gelb', 'text-akzent', 'text-gruen', 'text-gruen']

function FigureRow({ figure, progress }: { figure: PoleFigure; progress: PoleProgress | undefined }) {
  const stage = bestStage(progress)
  return (
    <li>
      <Link to={`/pole/${figure.id}`} className="karte flex min-h-16 items-center gap-3 px-3 py-2 active:opacity-70">
        <ExerciseFigure pose={figure.poses[0]} className="h-14 w-14 shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium">{figure.name}</div>
          <div className="mt-0.5 truncate text-xs text-gedimmt">
            {figure.aliases?.length ? `${figure.aliases.join(', ')} · ` : ''}
            {figure.categories.map((c) => CATEGORY_LABEL.get(c)).join(', ')}
          </div>
          {stage > 0 && <div className={`mt-0.5 text-xs font-semibold ${STAGE_COLOR[stage]}`}>{POLE_STAGES[stage].label}</div>}
        </div>
        <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
      </Link>
    </li>
  )
}

/** Pole Dance: Figuren-Bibliothek mit Filter, die eigenen Figuren und dazu passende Workouts. */
export default function PolePage() {
  const settings = useSettings()
  const exercises = useExerciseMap()
  const templates = useLiveQuery(async () => (await db.templates.toArray()).filter((t) => t.sport === 'stretching'), [])
  const [level, setLevel] = useState<PoleLevel | 'alle'>('alle')
  const [category, setCategory] = useState<PoleCategory | 'alle'>('alle')
  const [query, setQuery] = useState('')

  const found = useMemo(() => {
    const q = query.trim().toLowerCase()
    return POLE_FIGURES.filter(
      (f) =>
        (level === 'alle' || f.level === level) &&
        (category === 'alle' || f.categories.includes(category)) &&
        (!q || f.name.toLowerCase().includes(q) || (f.aliases ?? []).some((a) => a.toLowerCase().includes(q))),
    )
  }, [level, category, query])

  if (!settings || !exercises || !templates) return null
  const progress = settings.poleProgress
  const mine = (settings.poleFigures ?? []).flatMap((id) => POLE_FIGURE_BY_ID.get(id) ?? [])
  const recommended = recommendedWorkouts(figuresInWork(settings.poleFigures, POLE_FIGURE_BY_ID, progress), POLE_WORKOUT_LINKS, templates)
  const chip = (on: boolean) => `min-h-9 shrink-0 rounded-full px-3 text-sm font-semibold ${on ? 'bg-akzent text-grund' : 'bg-hoch text-gedimmt'}`

  return (
    <div className="space-y-6">
      <div>
        <Link to="/" className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-gedimmt">
          <ArrowLeft size={18} aria-hidden /> Start
        </Link>
        <h1 className="text-2xl font-bold">Pole Dance</h1>
        <p className="mt-1 text-sm text-gedimmt">
          {POLE_FIGURES.length} Figuren mit Zeichnung, Ablauf und Hinweisen. Trag ein, wie weit du bist, je Seite und für Static und Spinning. Texte, Einstufungen und Zeichnungen sind nicht von
          einer Trainerin oder einem Trainer geprüft.
        </p>
      </div>

      <Link to="/workouts/pole" className="karte flex min-h-14 items-center gap-3 px-4 py-3 active:opacity-70">
        <Dumbbell size={20} className="shrink-0 text-akzent" aria-hidden />
        <div className="min-w-0 flex-1">
          <div className="font-medium">Workouts</div>
          <div className="mt-0.5 text-xs text-gedimmt">Conditioning, Flexibility und Technik, mit und ohne Pole.</div>
        </div>
        <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
      </Link>

      {recommended.length > 0 && (
        <section className="space-y-2">
          <h2 className="ueberschrift">Empfohlen für deine Figuren</h2>
          <ul className="space-y-2">
            {recommended.map(({ template, for: names }) => (
              <li key={template.id}>
                <Link to={`/dehnen/workout/${template.id}`} className="karte flex min-h-14 items-center gap-3 px-4 py-3 active:opacity-70">
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">{template.name}</div>
                    <div className="mt-0.5 text-xs text-gedimmt">
                      ca. {flexMinutes(template, exercises)} Min. · für {names.slice(0, 3).join(', ')}
                      {names.length > 3 ? ` und ${names.length - 3} weitere` : ''}
                    </div>
                  </div>
                  <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-2">
        <h2 className="ueberschrift">Meine Figuren</h2>
        {mine.length === 0 ? (
          <p className="karte p-4 text-sm text-gedimmt">Noch keine gewählt. Such dir unten Figuren aus, an denen du arbeitest: dann schlägt die App passende Workouts vor.</p>
        ) : (
          <ul className="space-y-2">
            {mine.map((f) => (
              <FigureRow key={f.id} figure={f} progress={progress?.[f.id]} />
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="ueberschrift">Bibliothek</h2>
        <label className="karte flex min-h-12 items-center gap-2 px-3">
          <Search size={18} className="shrink-0 text-gedimmt" aria-hidden />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Figur suchen" aria-label="Figur suchen" className="min-w-0 flex-1 bg-transparent py-2 outline-none" />
        </label>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="Schwierigkeit">
          <button type="button" aria-pressed={level === 'alle'} onClick={() => setLevel('alle')} className={chip(level === 'alle')}>
            Alle
          </button>
          {POLE_LEVELS.map((l) => (
            <button key={l.id} type="button" aria-pressed={level === l.id} onClick={() => setLevel(l.id)} className={chip(level === l.id)}>
              {l.label}
            </button>
          ))}
        </div>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="Kategorie">
          <button type="button" aria-pressed={category === 'alle'} onClick={() => setCategory('alle')} className={chip(category === 'alle')}>
            Alle Kategorien
          </button>
          {POLE_CATEGORIES.map((c) => (
            <button key={c.id} type="button" aria-pressed={category === c.id} onClick={() => setCategory(c.id)} className={chip(category === c.id)}>
              {c.label}
            </button>
          ))}
        </div>
        {found.length === 0 && <p className="karte p-4 text-sm text-gedimmt">Keine Figur gefunden.</p>}
        {POLE_LEVELS.map((l) => {
          const list = found.filter((f) => f.level === l.id)
          if (list.length === 0) return null
          return (
            <div key={l.id} className="space-y-2">
              <div>
                <h3 className="font-semibold">
                  {l.label} <span className="font-normal text-gedimmt">({list.length})</span>
                </h3>
                <p className="text-xs text-gedimmt">{l.hint}</p>
              </div>
              <ul className="space-y-2">
                {list.map((f) => (
                  <FigureRow key={f.id} figure={f} progress={progress?.[f.id]} />
                ))}
              </ul>
            </div>
          )
        })}
      </section>
    </div>
  )
}
