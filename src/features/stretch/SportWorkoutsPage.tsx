import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, ChevronRight, Target } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { useExerciseMap } from '../../db/hooks.ts'
import { db } from '../../db/schema.ts'
import { flexMinutes } from '../../engine/flex.ts'
import { inSeedOrder } from '../../sports/flex.ts'
import { MODULE_BY_ID } from '../../sports/index.ts'
import type { SportId } from '../../types.ts'
import { SportStripe, useSimple } from '../../ui/simple.tsx'

/** Workouts aus Flexibility & Mobility, die auch unter einer anderen Sportart stehen (z. B. Ballet Conditioning unter Tanzen). */
export default function SportWorkoutsPage() {
  const { sport } = useParams()
  const exercises = useExerciseMap()
  const simple = useSimple()
  const workouts = useLiveQuery(async () => inSeedOrder((await db.templates.toArray()).filter((t) => t.sport === 'stretching' && t.sports?.includes(sport as SportId))), [sport])
  if (!exercises || !workouts) return null
  const module = MODULE_BY_ID.get(sport as SportId)
  const categories = [...new Set(workouts.map((t) => t.category ?? 'Workouts'))]

  return (
    <div className="space-y-6">
      <div>
        <Link to="/" className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-gedimmt">
          <ArrowLeft size={18} aria-hidden /> Start
        </Link>
        <h1 className="text-2xl font-bold">{module?.name ?? 'Workouts'}</h1>
        <p className="mt-1 text-sm text-gedimmt">
          Workouts mit Sätzen und Haltezeiten für Kraft und Beweglichkeit. Sie zählen als eine Einheit bei Flexibility &amp; Mobility; Übungen, bei denen Muskeln aktiv arbeiten, zählen in
          dein Wochenvolumen.
        </p>
      </div>
      <Link to={`/beweglichkeit?sport=${sport}`} className="karte flex min-h-14 items-center gap-3 px-4 py-3 active:opacity-70">
        <Target size={20} className="shrink-0 text-akzent" aria-hidden />
        <div className="min-w-0 flex-1">
          <div className="font-medium">Ziele &amp; Messwerte</div>
          <div className="mt-0.5 text-xs text-gedimmt">Ziel wählen, messen, Fortschritt sehen.</div>
        </div>
        <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
      </Link>
      {sport === 'pole' && (
        <Link to="/pole" className="karte flex min-h-14 items-center gap-3 px-4 py-3 active:opacity-70">
          <div className="min-w-0 flex-1">
            <div className="font-medium">Figuren</div>
            <div className="mt-0.5 text-xs text-gedimmt">Bibliothek, dein Stand und Workouts passend zu deinen Figuren.</div>
          </div>
          <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
        </Link>
      )}
      {workouts.length === 0 && <p className="karte p-4 text-sm text-gedimmt">Für diese Sportart gibt es noch keine Workouts.</p>}
      {categories.map((category) => (
        <section key={category} className="space-y-2">
          <h2 className="ueberschrift">{category}</h2>
          {simple && (
            <ul className="karte divide-y divide-white/10">
              {workouts
                .filter((t) => (t.category ?? 'Workouts') === category)
                .map((t) => (
                  <li key={t.id}>
                    <Link to={`/dehnen/workout/${t.id}`} className="flex min-h-14 items-stretch gap-3 px-4 py-3 active:opacity-70">
                      <SportStripe sport={sport as SportId} />
                      <div className="min-w-0 flex-1">
                        <div className="font-medium">{t.name}</div>
                        <div className="mt-0.5 text-xs text-gedimmt">
                          ca. {flexMinutes(t, exercises)} Min. · {t.exercises.length} Übungen
                          {t.poleSetting ? ` · ${t.poleSetting === 'on' ? 'mit Pole' : t.poleSetting === 'off' ? 'ohne Pole' : 'mit und ohne Pole'}` : ''}
                        </div>
                      </div>
                      <ChevronRight size={18} className="shrink-0 self-center text-gedimmt" aria-hidden />
                    </Link>
                  </li>
                ))}
            </ul>
          )}
          <ul className={simple ? 'hidden' : 'space-y-2'}>
            {workouts
              .filter((t) => (t.category ?? 'Workouts') === category)
              .map((t) => (
                <li key={t.id}>
                  <Link to={`/dehnen/workout/${t.id}`} className="karte flex min-h-14 items-center gap-3 px-4 py-3 active:opacity-70">
                    <div className="min-w-0 flex-1">
                      <div className="font-medium">{t.name}</div>
                      <div className="mt-0.5 text-xs text-gedimmt">
                        ca. {flexMinutes(t, exercises)} Min. · {t.exercises.length} Übungen
                        {t.poleSetting ? ` · ${t.poleSetting === 'on' ? 'mit Pole' : t.poleSetting === 'off' ? 'ohne Pole' : 'mit und ohne Pole'}` : ''}
                      </div>
                    </div>
                    <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
