import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, Camera, Check, ChevronDown, ChevronRight, ShieldAlert, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { addFlexPhoto, deleteFlexPhoto } from '../../db/flexGoals.ts'
import { useExerciseMap, useSettings } from '../../db/hooks.ts'
import { setPoleHold, setPoleStage, togglePoleFigure, togglePoleVariant, updatePoleProgress } from '../../db/pole.ts'
import { db } from '../../db/schema.ts'
import { flexMinutes } from '../../engine/flex.ts'
import { POLE_QUALITY, POLE_SOLID, POLE_STAGES, bestStage, poleCells, weakerSide, workoutsForFigure } from '../../engine/pole.ts'
import { formatDayTime } from '../../engine/time.ts'
import { FLEX_GOAL_BY_ID } from '../../sports/goals.ts'
import { POLE_FIGURE_BY_ID } from '../../sports/pole/figures.ts'
import { POLE_THEME_GOALS, POLE_THEME_LABEL, POLE_WORKOUT_LINKS } from '../../sports/pole/links.ts'
import { POLE_CATEGORIES, POLE_LEVELS, POLE_SAFETY_LABEL } from '../../sports/pole/types.ts'
import type { PoleStage } from '../../types.ts'
import ExerciseFigure from '../../ui/ExerciseFigure.tsx'
import { shrinkImage } from '../../ui/image.ts'
import { FocusCard, useSimple } from '../../ui/simple.tsx'

const CATEGORY_LABEL = new Map(POLE_CATEGORIES.map((c) => [c.id, c.label]))
const LEVEL_LABEL = new Map(POLE_LEVELS.map((l) => [l.id, l.label]))

function Fold({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="karte">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 font-medium [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown size={16} className="shrink-0 text-gedimmt" aria-hidden />
      </summary>
      <div className="space-y-3 px-4 pb-4 text-sm">{children}</div>
    </details>
  )
}

/** Eine Pole-Figur: Zeichnung, Ablauf, Hinweise, Voraussetzungen, der eigene Stand und passende Workouts. */
export default function PoleFigurePage() {
  const { id } = useParams()
  const figure = id ? POLE_FIGURE_BY_ID.get(id) : undefined
  const settings = useSettings()
  const exercises = useExerciseMap()
  const templates = useLiveQuery(async () => (await db.templates.toArray()).filter((t) => t.sport === 'stretching'), [])
  const photos = useLiveQuery(() => (id ? db.flexPhotos.where('goalId').equals(id).sortBy('at') : []), [id])
  const [photoError, setPhotoError] = useState(false)
  const simple = useSimple()
  // einfache Ansicht: Stand je Stangenart getrennt zeigen
  const [modeTab, setModeTab] = useState<string>()
  // ungespeicherte Notiz, an ihre Figur gebunden: beim Wechsel der Figur gilt wieder die gespeicherte
  const [draft, setDraft] = useState<{ id: string; text: string } | null>(null)

  if (!figure) return <Navigate to="/pole" replace />
  if (!settings || !exercises || !templates || !photos) return null

  const progress = settings.poleProgress?.[figure.id]
  const mine = (settings.poleFigures ?? []).includes(figure.id)
  const cells = poleCells(figure)
  const weak = weakerSide(figure, progress)
  const prerequisites = (figure.prerequisites ?? []).flatMap((p) => POLE_FIGURE_BY_ID.get(p) ?? [])
  const openPre = prerequisites.filter((p) => bestStage(settings.poleProgress?.[p.id]) < POLE_SOLID)
  const workouts = workoutsForFigure(figure, POLE_WORKOUT_LINKS, templates)
  const goals = [...new Set(figure.themes.flatMap((t) => POLE_THEME_GOALS[t] ?? []))].flatMap((g) => FLEX_GOAL_BY_ID.get(g) ?? [])
  const note = draft?.id === figure.id ? draft.text : null
  const noteText = note ?? progress?.note ?? ''
  const modes = [...new Set(cells.map((c) => c.mode))]
  // die schwächere Seite geht schon mindestens mit Hilfestellung: nur dann gibt es dafür eine Fokuskarte
  const weakStarted = !!weak && Math.max(progress?.stages?.[`${weak}-static`] ?? 0, progress?.stages?.[`${weak}-spinning`] ?? 0) > 0
  const mode = modeTab && modes.includes(modeTab) ? modeTab : modes[0]
  const safety = (figure.caution || figure.safety?.length) && (
    <div className="karte border-gelb/40 bg-gelb/10 p-4 text-sm">
      <div className="flex items-center gap-2 font-semibold">
        <ShieldAlert size={18} className="shrink-0 text-gelb" aria-hidden /> Sicherheit
      </div>
      {figure.safety && figure.safety.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {figure.safety.map((s) => (
            <span key={s} className="chip text-gelb">
              {POLE_SAFETY_LABEL[s]}
            </span>
          ))}
        </div>
      )}
      {figure.caution && <p className="mt-2">{figure.caution}</p>}
    </div>
  )

  return (
    <div className="space-y-5">
      <div>
        <Link to="/pole" className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-gedimmt">
          <ArrowLeft size={18} aria-hidden /> Figuren
        </Link>
        <h1 className="text-2xl font-bold">{figure.name}</h1>
        {figure.aliases && figure.aliases.length > 0 && <p className="mt-0.5 text-sm text-gedimmt">auch: {figure.aliases.join(', ')}</p>}
        <div className="mt-2 flex flex-wrap gap-1.5">
          <span className="chip text-akzent">{LEVEL_LABEL.get(figure.level)}</span>
          {figure.categories.map((c) => (
            <span key={c} className="chip">
              {CATEGORY_LABEL.get(c)}
            </span>
          ))}
          {figure.collective && <span className="chip">Sammelbegriff</span>}
        </div>
      </div>

      {/* einfache Ansicht: Sicherheit steht ganz oben, vor Zeichnung und Ablauf */}
      {simple && safety}

      <div className="karte p-3">
        <div className="flex justify-center gap-2">
          {figure.poses.map((pose, n) => (
            <figure key={n} className="w-1/2 max-w-[13rem]">
              <ExerciseFigure pose={pose} className="w-full" />
              {(pose.label || figure.poses.length > 1) && <figcaption className="px-1 pb-1 text-center text-[11px] leading-tight text-gedimmt">{pose.label ?? (n === 0 ? 'Einstieg' : 'Endposition')}</figcaption>}
            </figure>
          ))}
        </div>
        <p className="mt-2 text-sm">{figure.about}</p>
      </div>

      {(!figure.sources?.length || figure.doubt) && (
        <p className="karte p-3 text-xs text-gedimmt">
          {figure.sources?.length ? 'Hinweis: ' : 'Diese Beschreibung ließ sich nicht an einer Quelle prüfen. '}
          {figure.doubt ?? 'Lass dir die Figur im Zweifel im Kurs zeigen.'}
        </p>
      )}

      {!simple && safety}

      <section className="karte space-y-3 p-4 text-sm">
        <h2 className="ueberschrift">So geht es</h2>
        <ol className="list-decimal space-y-1.5 pl-5">
          {figure.how.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <h2 className="ueberschrift">Darauf kommt es an</h2>
        <ul className="list-disc space-y-1.5 pl-5">
          {figure.cues.map((cue) => (
            <li key={cue}>{cue}</li>
          ))}
        </ul>
      </section>

      {(figure.requires || prerequisites.length > 0) && (
        <section className="space-y-2">
          <h2 className="ueberschrift">Voraussetzungen</h2>
          {figure.requires && <p className="karte p-4 text-sm">{figure.requires}</p>}
          {prerequisites.length > 0 && (
            <ul className="karte divide-y divide-rand">
              {prerequisites.map((p) => {
                const ok = bestStage(settings.poleProgress?.[p.id]) >= POLE_SOLID
                return (
                  <li key={p.id}>
                    <Link to={`/pole/${p.id}`} className="flex min-h-12 items-center gap-3 px-4 py-2 active:opacity-70">
                      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${ok ? 'bg-gruen text-grund' : 'border border-gedimmt'}`}>{ok && <Check size={14} aria-hidden />}</span>
                      <span className="min-w-0 flex-1 truncate">{p.name}</span>
                      <span className="shrink-0 text-xs text-gedimmt">{ok ? 'sitzt' : 'noch offen'}</span>
                      <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
          {openPre.length > 0 && <p className="text-xs text-gedimmt">Erst wenn diese Figuren sicher sitzen, lohnt sich der Einstieg hier.</p>}
        </section>
      )}

      <section className="space-y-2">
        <h2 className="ueberschrift">Mein Stand</h2>
        {simple && modes.length > 1 && (
          <div className="flex rounded-2xl bg-hoch p-1" role="tablist" aria-label="Stangenart">
            {modes.map((m) => (
              <button key={m} type="button" role="tab" aria-selected={m === mode} onClick={() => setModeTab(m)} className={`min-h-11 flex-1 rounded-xl text-sm font-semibold ${m === mode ? 'bg-akzent text-grund' : 'text-gedimmt'}`}>
                {m}
              </button>
            ))}
          </div>
        )}
        {simple && (
          <div className={`grid gap-2 ${cells.filter((c) => c.mode === mode).length > 1 ? 'grid-cols-2' : ''}`}>
            {cells
              .filter((c) => c.mode === mode)
              .map((cell) => {
                const stage = progress?.stages?.[cell.id] ?? 0
                const hold = progress?.holds?.[cell.id]
                return (
                  <div key={cell.id} className="karte space-y-2 p-3">
                    <div className="text-sm font-semibold">{cell.side || 'Stand'}</div>
                    <select
                      aria-label={`Stand ${cell.side} ${cell.mode}`}
                      value={stage}
                      onChange={(e) => void setPoleStage(db, figure.id, cell.id, Number(e.target.value) as PoleStage)}
                      className={`feld w-full px-2 ${stage >= POLE_SOLID ? 'text-gruen' : ''}`}
                    >
                      {POLE_STAGES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                    {figure.holdable && stage > 0 && (
                      <label className="block text-xs text-gedimmt">
                        Beste Haltedauer
                        <span className="mt-1 flex items-baseline gap-1.5">
                          <input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            max={600}
                            defaultValue={hold ?? ''}
                            key={`${cell.id}-${hold ?? ''}`}
                            onBlur={(e) => void setPoleHold(db, figure.id, cell.id, Number(e.target.value) || undefined)}
                            aria-label={`Haltedauer ${cell.side} ${cell.mode} in Sekunden`}
                            placeholder="0"
                            className="feld w-20 px-2 text-center text-2xl font-semibold tabular-nums text-schrift"
                          />
                          <span className="text-sm">Sek.</span>
                        </span>
                      </label>
                    )}
                  </div>
                )
              })}
          </div>
        )}
        {simple && weak && weakStarted && (
          <FocusCard label="Seitenunterschied" title={`Deine ${weak === 'links' ? 'linke' : 'rechte'} Seite hinkt hinterher`}>
            <p className="mt-2 text-sm">Fang im Training mit ihr an.</p>
            {workouts.length > 0 && (
              <Link to={`/dehnen/workout/${workouts[0].id}`} className="taste-dunkel mt-4 w-full">
                Passendes Conditioning ansehen
              </Link>
            )}
          </FocusCard>
        )}
        {simple && weak && !weakStarted && (
          <p className="text-sm text-gelb">Deine {weak === 'links' ? 'linke' : 'rechte'} Seite hinkt hinterher. Fang im Training mit ihr an.</p>
        )}
        {!simple && (
        <div className="karte divide-y divide-rand">
          {cells.map((cell) => {
            const stage = progress?.stages?.[cell.id] ?? 0
            return (
              <div key={cell.id} className="space-y-2 px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-medium">{[cell.side, cell.mode].filter(Boolean).join(' · ')}</span>
                  <select
                    aria-label={`Stand ${cell.side} ${cell.mode}`}
                    value={stage}
                    onChange={(e) => void setPoleStage(db, figure.id, cell.id, Number(e.target.value) as PoleStage)}
                    className={`feld w-auto min-w-[11rem] ${stage >= POLE_SOLID ? 'text-gruen' : ''}`}
                  >
                    {POLE_STAGES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
                {figure.holdable && stage > 0 && (
                  <label className="flex items-center justify-between gap-3 text-sm text-gedimmt">
                    Beste Haltedauer in Sekunden
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={600}
                      defaultValue={progress?.holds?.[cell.id] ?? ''}
                      key={`${cell.id}-${progress?.holds?.[cell.id] ?? ''}`}
                      onBlur={(e) => void setPoleHold(db, figure.id, cell.id, Number(e.target.value) || undefined)}
                      aria-label={`Haltedauer ${cell.side} ${cell.mode}`}
                      className="feld w-24 text-right"
                    />
                  </label>
                )}
              </div>
            )
          })}
        </div>
        )}
        {!simple && weak && <p className="text-sm text-gelb">Deine {weak === 'links' ? 'linke' : 'rechte'} Seite hinkt hinterher. Fang im Training mit ihr an.</p>}
        <div className="karte space-y-3 p-4">
          <div>
            <div className="text-sm font-medium">Ausführung</div>
            <div className="mt-2 flex rounded-xl bg-hoch p-1" role="group" aria-label="Ausführung">
              {POLE_QUALITY.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  aria-pressed={progress?.quality === q.id}
                  onClick={() => void updatePoleProgress(db, figure.id, (old) => ({ ...old, quality: old.quality === q.id ? undefined : q.id }))}
                  className={`min-h-10 flex-1 rounded-lg text-sm font-semibold ${progress?.quality === q.id ? 'bg-akzent text-grund' : 'text-gedimmt'}`}
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>
          <label className="block text-sm font-medium">
            Notiz
            <textarea
              value={noteText}
              onChange={(e) => setDraft({ id: figure.id, text: e.target.value })}
              onBlur={() => note !== null && void updatePoleProgress(db, figure.id, (old) => ({ ...old, note: note.trim() || undefined }))}
              rows={2}
              placeholder="z. B. Kontaktpunkte, was noch hakt, womit es besser ging"
              className="feld mt-2 w-full font-normal"
            />
          </label>
        </div>
        <button type="button" className={mine ? 'taste w-full text-gedimmt' : 'taste-akzent w-full'} onClick={() => void togglePoleFigure(db, figure.id)}>
          {mine ? 'Aus „Meine Figuren" nehmen' : 'Zu „Meine Figuren"'}
        </button>
      </section>

      {(figure.grips?.length || figure.contact?.length || figure.entries?.length) && (
        <Fold title="Griffe, Kontaktpunkte, Ein- und Ausstiege">
          {figure.contact && figure.contact.length > 0 && (
            <div>
              <div className="font-medium">Kontaktpunkte</div>
              <p className="mt-1 text-gedimmt">{figure.contact.join(' · ')}</p>
            </div>
          )}
          {(['grips', 'entries'] as const).map((kind) => {
            const list = figure[kind]
            if (!list?.length) return null
            return (
              <div key={kind}>
                <div className="font-medium">{kind === 'grips' ? 'Griffvarianten' : 'Ein- und Ausstiege'}</div>
                <p className="mt-0.5 text-xs text-gedimmt">Tipp an, was schon geht.</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {list.map((v) => {
                    const on = (progress?.[kind] ?? []).includes(v)
                    return (
                      <button key={v} type="button" aria-pressed={on} onClick={() => void togglePoleVariant(db, figure.id, kind, v)} className={`min-h-9 rounded-full px-3 text-left text-sm ${on ? 'bg-gruen text-grund' : 'bg-hoch'}`}>
                        {v}
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </Fold>
      )}

      {(workouts.length > 0 || goals.length > 0 || figure.themes.length > 0) && (
        <section className="space-y-2">
          <h2 className="ueberschrift">Dafür trainieren</h2>
          <p className="text-sm text-gedimmt">Die Figur braucht: {figure.themes.map((t) => POLE_THEME_LABEL[t]).join(', ')}.</p>
          {(workouts.length > 0 || goals.length > 0) && (
            <ul className="karte divide-y divide-rand">
              {workouts.map((t) => (
                <li key={t.id}>
                  <Link to={`/dehnen/workout/${t.id}`} className="flex min-h-12 items-center gap-3 px-4 py-2 active:opacity-70">
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{t.name}</div>
                      <div className="text-xs text-gedimmt">
                        Workout · ca. {flexMinutes(t, exercises)} Min.{t.poleSetting ? ` · ${t.poleSetting === 'on' ? 'mit Pole' : t.poleSetting === 'off' ? 'ohne Pole' : 'mit und ohne Pole'}` : ''}
                      </div>
                    </div>
                    <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
                  </Link>
                </li>
              ))}
              {goals.map((g) => (
                <li key={g.id}>
                  <Link to={`/beweglichkeit/${g.id}`} className="flex min-h-12 items-center gap-3 px-4 py-2 active:opacity-70">
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{g.name}</div>
                      <div className="text-xs text-gedimmt">Ziel mit Messwerten</div>
                    </div>
                    <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {figure.sources && figure.sources.length > 0 && (
        <Fold title="Quellen">
          <p className="text-gedimmt">An diesen Seiten wurden Form und Beschreibung geprüft. Der Text ist eigener Wortlaut.</p>
          <ul className="space-y-1.5">
            {figure.sources.map((url) => (
              <li key={url}>
                <a href={url} target="_blank" rel="noreferrer" className="break-all text-akzent underline">
                  {url.replace(/^https?:\/\/(www\.)?/, '')}
                </a>
              </li>
            ))}
          </ul>
        </Fold>
      )}

      <section className="space-y-2">
        <h2 className="ueberschrift">Fotos</h2>
        {photos.length > 0 && (
          <ul className="grid grid-cols-3 gap-2">
            {[...photos].reverse().map((ph) => (
              <li key={ph.id} className="karte overflow-hidden">
                <img src={ph.dataUrl} alt={`Foto vom ${formatDayTime(new Date(ph.at))}`} className="aspect-square w-full object-cover" />
                <div className="flex items-center justify-between gap-1 pl-2">
                  <span className="truncate text-[11px] text-gedimmt">{new Date(ph.at).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric', year: '2-digit' })}</span>
                  <button type="button" aria-label="Foto löschen" onClick={() => void deleteFlexPhoto(db, ph.id)} className="flex h-9 w-9 shrink-0 items-center justify-center active:opacity-70">
                    <Trash2 size={16} className="text-gedimmt" aria-hidden />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <label className="taste w-full cursor-pointer">
          <Camera size={16} aria-hidden /> Foto hinzufügen
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (!file) return
              try {
                setPhotoError(false)
                await addFlexPhoto(db, figure.id, await shrinkImage(file))
              } catch {
                setPhotoError(true)
              }
            }}
          />
        </label>
        {photoError && <p className="text-sm text-rot">Das Bild ließ sich nicht lesen.</p>}
        <p className="text-xs text-gedimmt">Freiwillig, zum Vergleichen. Die Fotos bleiben verkleinert auf diesem Gerät und stehen in der Sicherung (Daten).</p>
      </section>
    </div>
  )
}
