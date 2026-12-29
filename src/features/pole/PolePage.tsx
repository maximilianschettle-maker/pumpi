import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, ChevronRight, Dumbbell, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useExerciseMap, useSettings } from '../../db/hooks.ts'
import { db } from '../../db/schema.ts'
import { flexMinutes } from '../../engine/flex.ts'
import { POLE_STAGES, bestStage, figuresInWork, poleCells, recommendedWorkouts, weakerSide } from '../../engine/pole.ts'
import { POLE_FIGURES, POLE_FIGURE_BY_ID } from '../../sports/pole/figures.ts'
import { POLE_WORKOUT_LINKS } from '../../sports/pole/links.ts'
import { POLE_CATEGORIES, POLE_LEVELS, type PoleCategory, type PoleFigure, type PoleLevel } from '../../sports/pole/types.ts'
import type { PoleProgress } from '../../types.ts'
import ExerciseFigure from '../../ui/ExerciseFigure.tsx'
import { FocusCard, SportStripe, useSimple } from '../../ui/simple.tsx'

const CATEGORY_LABEL = new Map(POLE_CATEGORIES.map((c) => [c.id, c.label]))
const STAGE_COLOR = ['text-gedimmt', 'text-gelb', 'text-akzent', 'text-gruen', 'text-gruen']
const LEVEL_LABEL = new Map(POLE_LEVELS.map((l) => [l.id, l.label]))

/** Einfache Ansicht: Zeile ohne abgeschnittene Namen, mit Stufe und violettem Streifen. */
function SimpleFigureRow({ figure, progress }: { figure: PoleFigure; progress: PoleProgress | undefined }) {
  const stage = bestStage(progress)
  return (
    <li>
      <Link to={`/pole/${figure.id}`} className="karte flex min-h-16 items-center gap-3 px-3 py-3 active:opacity-70">
        <SportStripe sport="pole" />
        <ExerciseFigure pose={figure.poses[0]} className="h-14 w-14 shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="break-words font-semibold leading-snug">{figure.name}</div>
          {figure.aliases && figure.aliases.length > 0 && <div className="mt-0.5 break-words text-xs text-gedimmt">auch: {figure.aliases.join(', ')}</div>}
          <div className="mt-0.5 text-xs text-gedimmt">
            {LEVEL_LABEL.get(figure.level)} · {figure.categories.map((c) => CATEGORY_LABEL.get(c)).join(', ')}
          </div>
          {stage > 0 && <div className={`mt-0.5 text-xs font-semibold ${STAGE_COLOR[stage]}`}>{POLE_STAGES[stage].label}</div>}
        </div>
        <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
      </Link>
    </li>
  )
}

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
  const simple = useSimple()
  // einfache Ansicht: Reiter „Meine Figuren" / „Alle Figuren"; ohne Wahl gilt „Meine", sobald es welche gibt
  const [tab, setTab] = useState<'meine' | 'alle'>()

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
  const Row = simple ? SimpleFigureRow : FigureRow
  const showTab = tab ?? (mine.length > 0 ? 'meine' : 'alle')
  // Einfache Ansicht: Fokus aus dem vorhandenen Hinweis „eine Seite hinkt hinterher". Nur eigene Figuren, bei denen
  // auch die schwächere Seite schon mindestens mit Hilfestellung geht; „Noch nicht" ist nie eine Aufforderung.
  const focus = (() => {
    if (!simple) return undefined
    let pick: { figure: PoleFigure; weak: 'links' | 'rechts'; gap: number; text: string } | undefined
    for (const figure of mine) {
      const weak = weakerSide(figure, progress?.[figure.id])
      if (!weak) continue
      const strong = weak === 'links' ? 'rechts' : 'links'
      const stages = progress?.[figure.id]?.stages ?? {}
      for (const cell of poleCells(figure)) {
        if (!cell.id.startsWith(weak)) continue
        const own = stages[cell.id] ?? 0
        const other = stages[cell.id.replace(weak, strong) as typeof cell.id] ?? 0
        if (own < 1 || other <= own) continue
        if (!pick || other - own > pick.gap)
          pick = { figure, weak, gap: other - own, text: `${cell.mode}: ${weak === 'links' ? 'links' : 'rechts'} ${POLE_STAGES[own].label}, ${strong} ${POLE_STAGES[other].label}.` }
      }
    }
    return pick
  })()
  const chip = (on: boolean) => `${simple ? 'min-h-11' : 'min-h-9'} shrink-0 rounded-full px-3 text-sm font-semibold ${on ? 'bg-akzent text-grund' : 'bg-hoch text-gedimmt'}`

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

      {focus && (
        <FocusCard label={`Deine ${focus.weak === 'links' ? 'linke' : 'rechte'} Seite hinkt hinterher`} title={focus.figure.name}>
          <p className="mt-2 text-sm">{focus.text} Fang im Training mit der schwächeren Seite an.</p>
          <Link to={`/pole/${focus.figure.id}`} className="taste-dunkel mt-4 w-full">
            Figur ansehen
          </Link>
        </FocusCard>
      )}

      <Link to="/workouts/pole" className="karte flex min-h-14 items-center gap-3 px-4 py-3 active:opacity-70">
        {simple ? <SportStripe sport="pole" className="-ml-1" /> : <Dumbbell size={20} className="shrink-0 text-akzent" aria-hidden />}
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
                  {simple && <SportStripe sport="pole" className="-ml-1" />}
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

      {simple && (
        <div className="flex rounded-2xl bg-hoch p-1" role="tablist" aria-label="Figuren">
          {(['meine', 'alle'] as const).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={showTab === t} onClick={() => setTab(t)} className={`min-h-11 flex-1 rounded-xl text-sm font-semibold ${showTab === t ? 'bg-akzent text-grund' : 'text-gedimmt'}`}>
              {t === 'meine' ? `Meine Figuren (${mine.length})` : `Alle Figuren (${POLE_FIGURES.length})`}
            </button>
          ))}
        </div>
      )}

      {(!simple || showTab === 'meine') && (
      <section className="space-y-2">
        <h2 className={simple ? 'sr-only' : 'ueberschrift'}>Meine Figuren</h2>
        {mine.length === 0 ? (
          simple ? (
            <div className="karte space-y-3 p-4 text-sm text-gedimmt">
              <p>Noch keine Figur gewählt. Such dir unter „Alle Figuren" aus, woran du arbeitest: dann schlägt die App passende Workouts vor.</p>
              <button type="button" className="taste w-full" onClick={() => setTab('alle')}>
                Alle Figuren ansehen
              </button>
            </div>
          ) : (
          <p className="karte p-4 text-sm text-gedimmt">Noch keine gewählt. Such dir unten Figuren aus, an denen du arbeitest: dann schlägt die App passende Workouts vor.</p>
          )
        ) : (
          <ul className="space-y-2">
            {mine.map((f) => (
              <Row key={f.id} figure={f} progress={progress?.[f.id]} />
            ))}
          </ul>
        )}
      </section>
      )}

      {(!simple || showTab === 'alle') && (
      <section className="space-y-3">
        <h2 className={simple ? 'sr-only' : 'ueberschrift'}>Bibliothek</h2>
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
        {simple && <p className="text-xs text-gedimmt tabular-nums">{found.length} {found.length === 1 ? 'Figur' : 'Figuren'}</p>}
        {found.length === 0 &&
          (simple ? (
            <div className="karte space-y-3 p-4 text-sm text-gedimmt">
              <p>Keine Figur gefunden.</p>
              <button
                type="button"
                className="taste w-full"
                onClick={() => {
                  setQuery('')
                  setLevel('alle')
                  setCategory('alle')
                }}
              >
                Filter zurücksetzen
              </button>
            </div>
          ) : (
            <p className="karte p-4 text-sm text-gedimmt">Keine Figur gefunden.</p>
          ))}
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
                  <Row key={f.id} figure={f} progress={progress?.[f.id]} />
                ))}
              </ul>
            </div>
          )
        })}
      </section>
      )}
    </div>
  )
}
