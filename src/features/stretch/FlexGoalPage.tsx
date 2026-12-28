import { useLiveQuery } from 'dexie-react-hooks'
import { shrinkImage } from '../../ui/image.ts'
import { ArrowLeft, Camera, Check, ChevronDown, ChevronRight, Star, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useExerciseMap, useSettings } from '../../db/hooks.ts'
import { addFlexMeasure, addFlexPhoto, deleteFlexMeasure, deleteFlexPhoto, toggleFlexCheck, toggleFlexGoal } from '../../db/flexGoals.ts'
import { db } from '../../db/schema.ts'
import { flexMinutes } from '../../engine/flex.ts'
import { GROUP_LABEL, UNIT_LABEL, goalState, latestMeasure, weakerSide } from '../../engine/flexGoals.ts'
import { formatDayTime } from '../../engine/time.ts'
import { inSeedOrder } from '../../sports/flex.ts'
import { FLEX_GOAL_BY_ID } from '../../sports/goals.ts'

/** Ein Ziel: Stand, Meilensteine, Voraussetzungen zum Abhaken, passende Workouts, Messwert eintragen, Verlauf. */
export default function FlexGoalPage() {
  const { id } = useParams()
  const goal = id ? FLEX_GOAL_BY_ID.get(id) : undefined
  const settings = useSettings()
  const exercises = useExerciseMap()
  const templates = useLiveQuery(() => db.templates.toArray(), [])
  const photos = useLiveQuery(() => (id ? db.flexPhotos.where('goalId').equals(id).sortBy('at') : []), [id])
  const [photoError, setPhotoError] = useState(false)
  const [value, setValue] = useState('')
  const [side, setSide] = useState<'links' | 'rechts'>('links')
  const [mode, setMode] = useState<'aktiv' | 'passiv'>('passiv')
  const [note, setNote] = useState('')
  if (!settings || !exercises || !templates || !photos) return null
  if (!goal) {
    return (
      <div className="space-y-4">
        <Link to="/beweglichkeit" className="taste">
          <ArrowLeft size={18} aria-hidden /> Ziele
        </Link>
        <p className="text-sm text-gedimmt">Dieses Ziel gibt es nicht.</p>
      </div>
    )
  }

  const unit = UNIT_LABEL[goal.measure.unit]
  const measures = settings.flexMeasures ?? []
  const own = measures.filter((m) => m.goalId === goal.id)
  const state = goalState(goal, measures)
  const weaker = weakerSide(goal, state)
  const mine = (settings.flexGoals ?? []).includes(goal.id)
  const checked = new Set(settings.flexChecks?.[goal.id] ?? [])
  const workouts = inSeedOrder(templates.filter((t) => goal.workouts.includes(t.id)))
  const active = goal.measure.modes ? latestMeasure(measures, goal.id, undefined, 'aktiv') : undefined
  // Linien im Diagramm: je Seite bzw. je Art eine, älteste Werte links
  const keys = goal.measure.sides ? (['links', 'rechts'] as const) : goal.measure.modes ? (['passiv', 'aktiv'] as const) : ([undefined] as const)
  const series = keys.map((k) => ({
    label: k ?? goal.measure.label,
    points: own.filter((m) => (k === undefined ? true : goal.measure.sides ? m.side === k : (m.mode ?? 'passiv') === k)).map((m) => m.value),
  }))
  const allValues = own.map((m) => m.value)
  const lo = Math.min(...allValues)
  const hi = Math.max(...allValues)
  const number = Number(value.replace(',', '.'))
  const valid = value.trim() !== '' && Number.isFinite(number) && number >= 0 && number <= 400

  async function save() {
    await addFlexMeasure(db, { goalId: goal!.id, value: number, ...(goal!.measure.sides ? { side } : {}), ...(goal!.measure.modes ? { mode } : {}), note })
    setValue('')
    setNote('')
    // nach links gleich rechts messen
    if (goal!.measure.sides && side === 'links') setSide('rechts')
  }

  return (
    <div className="space-y-6">
      <div>
        <Link to="/beweglichkeit" className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-gedimmt">
          <ArrowLeft size={18} aria-hidden /> Ziele
        </Link>
        <h1 className="text-2xl font-bold">{goal.name}</h1>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <span className="chip">{GROUP_LABEL[goal.group]}</span>
          <span className="chip">
            {state.level} von {goal.steps.length} Meilensteinen
          </span>
        </div>
        <p className="mt-2 text-sm text-gedimmt">{goal.about}</p>
      </div>

      <button type="button" aria-pressed={mine} onClick={() => void toggleFlexGoal(db, goal.id)} className={mine ? 'taste w-full' : 'taste-akzent w-full'}>
        <Star size={16} className={mine ? 'fill-akzent text-akzent' : ''} aria-hidden /> {mine ? 'Ist eines meiner Ziele' : 'Zu meinen Zielen nehmen'}
      </button>

      {goal.guide && (
        <details className="karte" open>
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 font-medium [&::-webkit-details-marker]:hidden">
            So lernst du das
            <ChevronDown size={16} className="shrink-0 text-gedimmt" aria-hidden />
          </summary>
          <div className="space-y-3 px-4 pb-4 text-sm">
            {goal.guide.terms.length > 0 && (
              <div>
                <div className="font-medium">Begriffe</div>
                <dl className="mt-1 space-y-1.5">
                  {goal.guide.terms.map((t) => (
                    <div key={t.term}>
                      <dt className="inline font-semibold">{t.term}: </dt>
                      <dd className="inline text-gedimmt">{t.text}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
            <div>
              <div className="font-medium">So übst du</div>
              <ol className="mt-1 list-decimal space-y-1.5 pl-5 text-gedimmt">
                {goal.guide.steps.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ol>
            </div>
            {goal.guide.mistakes.length > 0 && (
              <div>
                <div className="font-medium">Häufige Fehler</div>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-gedimmt">
                  {goal.guide.mistakes.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </div>
            )}
            {goal.guide.sources && goal.guide.sources.length > 0 && (
              <div>
                <div className="font-medium">Quellen</div>
                <ul className="mt-1 space-y-1">
                  {goal.guide.sources.map((url) => (
                    <li key={url}>
                      <a href={url} target="_blank" rel="noreferrer" className="break-all text-xs text-akzent underline">
                        {url.replace(/^https?:\/\/(www\.)?/, '')}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </details>
      )}

      {goal.caution && <p className="karte border-gelb/40 bg-gelb/10 p-4 text-sm">{goal.caution}</p>}

      <section className="space-y-2">
        <h2 className="ueberschrift">Stand</h2>
        <div className="karte space-y-3 p-4">
          {state.current.length === 0 ? (
            <p className="text-sm text-gedimmt">Noch nicht gemessen. Trag unten deinen ersten Wert ein.</p>
          ) : (
            <div className="flex flex-wrap gap-x-6 gap-y-1">
              {state.current.map((m) => (
                <div key={m.id}>
                  <div className="text-xs text-gedimmt">{m.side ?? (goal.measure.modes ? 'passiv' : goal.measure.label)}</div>
                  <div className="text-lg font-semibold tabular-nums">
                    {m.value} {unit}
                  </div>
                </div>
              ))}
              {active && (
                <div>
                  <div className="text-xs text-gedimmt">aktiv</div>
                  <div className="text-lg font-semibold tabular-nums">
                    {active.value} {unit}
                  </div>
                </div>
              )}
            </div>
          )}
          {state.missingSide && <p className="text-sm text-gelb">Für eine Stufe fehlt noch der Wert für {state.missingSide}.</p>}
          {weaker && <p className="text-sm text-gedimmt">Die Stufe richtet sich nach der schwächeren Seite: {weaker}.</p>}
          <ol className="space-y-1.5">
            {goal.steps.map((s, i) => (
              <li key={s.label} className={`flex items-center gap-3 text-sm ${i < state.level ? '' : 'text-gedimmt'}`}>
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs ${i < state.level ? 'border-akzent bg-akzent text-grund' : 'border-rand'}`}>
                  {i < state.level ? <Check size={14} aria-hidden /> : i + 1}
                </span>
                <span className="min-w-0 flex-1">{s.label}</span>
                <span className="shrink-0 tabular-nums">
                  {goal.measure.better === 'weniger' ? (s.value === 0 ? '0' : `bis ${s.value}`) : `ab ${s.value}`} {unit}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="ueberschrift">Messwert eintragen</h2>
        <div className="karte space-y-3 p-4">
          <p className="text-sm">
            <span className="font-semibold">{goal.measure.label}.</span> <span className="text-gedimmt">{goal.measure.how}</span>
          </p>
          {goal.measure.sides && (
            <div className="flex rounded-xl bg-hoch p-1" role="group" aria-label="Seite">
              {(['links', 'rechts'] as const).map((s) => (
                <button key={s} type="button" aria-pressed={side === s} onClick={() => setSide(s)} className={`min-h-10 flex-1 rounded-lg text-sm font-semibold ${side === s ? 'bg-akzent text-grund' : 'text-gedimmt'}`}>
                  {s === 'links' ? 'Links' : 'Rechts'}
                </button>
              ))}
            </div>
          )}
          {goal.measure.modes && (
            <div className="flex rounded-xl bg-hoch p-1" role="group" aria-label="Aktiv oder passiv">
              {(['passiv', 'aktiv'] as const).map((x) => (
                <button key={x} type="button" aria-pressed={mode === x} onClick={() => setMode(x)} className={`min-h-10 flex-1 rounded-lg text-sm font-semibold ${mode === x ? 'bg-akzent text-grund' : 'text-gedimmt'}`}>
                  {x === 'passiv' ? 'Passiv' : 'Aktiv'}
                </button>
              ))}
            </div>
          )}
          <label className="flex items-center gap-3 text-sm">
            <span className="min-w-0 flex-1">Wert in {unit}</span>
            <input className="feld w-28 text-right tabular-nums" inputMode="decimal" aria-label={`${goal.measure.label} in ${unit}`} value={value} onChange={(e) => setValue(e.target.value)} placeholder="0" />
          </label>
          <label className="block text-sm">
            <span className="text-gedimmt">Beschwerden oder Bemerkung (freiwillig)</span>
            <input className="feld mt-1" value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} />
          </label>
          <button type="button" className="taste-akzent w-full" disabled={!valid} onClick={() => void save()}>
            Eintragen
          </button>
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="ueberschrift">
          Voraussetzungen · {goal.needs.filter((n) => checked.has(n.id)).length} von {goal.needs.length}
        </h2>
        <ul className="karte divide-y divide-rand">
          {goal.needs.map((n) => (
            <li key={n.id}>
              <button type="button" aria-pressed={checked.has(n.id)} onClick={() => void toggleFlexCheck(db, goal.id, n.id)} className="flex min-h-12 w-full items-center gap-3 px-4 py-2.5 text-left text-sm">
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${checked.has(n.id) ? 'border-akzent bg-akzent text-grund' : 'border-rand'}`}>
                  {checked.has(n.id) && <Check size={16} aria-hidden />}
                </span>
                <span className={checked.has(n.id) ? 'text-gedimmt' : ''}>{n.text}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="text-xs text-gedimmt">Die Voraussetzungen stehen nebeneinander, die Reihenfolge ist egal. Hak ab, was du sicher kannst.</p>
      </section>

      <section className="space-y-2">
        <h2 className="ueberschrift">Passende Workouts</h2>
        {workouts.length === 0 && <p className="karte p-4 text-sm text-gedimmt">Die passenden Workouts gehören zu einer Sportart, die du im Profil nicht gewählt hast.</p>}
        <ul className="space-y-2">
          {workouts.map((t) => (
            <li key={t.id}>
              <Link to={`/dehnen/workout/${t.id}`} className="karte flex min-h-14 items-center gap-3 px-4 py-3 active:opacity-70">
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{t.name}</div>
                  <div className="mt-0.5 text-xs text-gedimmt">
                    ca. {flexMinutes(t, exercises)} Min. · {t.exercises.length} Übungen
                  </div>
                </div>
                <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="ueberschrift">Fotos</h2>
        {photos.length > 0 && (
          <ul className="grid grid-cols-3 gap-2">
            {[...photos].reverse().map((ph) => (
              <li key={ph.id} className="karte relative overflow-hidden">
                <img src={ph.dataUrl} alt={`Foto vom ${formatDayTime(new Date(ph.at))}`} className="aspect-square w-full object-cover" />
                <div className="flex items-center justify-between gap-1 pl-2 text-[11px] text-gedimmt">
                  <span className="truncate">{new Date(ph.at).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' })}</span>
                  <button type="button" aria-label="Foto löschen" onClick={() => void deleteFlexPhoto(db, ph.id)} className="flex h-9 w-9 shrink-0 items-center justify-center active:opacity-70">
                    <Trash2 size={14} aria-hidden />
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
                await addFlexPhoto(db, goal.id, await shrinkImage(file))
              } catch {
                setPhotoError(true)
              }
            }}
          />
        </label>
        {photoError && <p className="text-sm text-rot">Das Bild ließ sich nicht lesen.</p>}
        <p className="text-xs text-gedimmt">Freiwillig, zum Vergleichen. Die Fotos bleiben verkleinert auf diesem Gerät und stehen in der Sicherung (Daten); sie machen die Sicherung größer.</p>
      </section>

      {own.length > 0 && (
        <section className="space-y-2">
          <h2 className="ueberschrift">Verlauf</h2>
          {series.some((s) => s.points.length >= 2) && (
            <div className="karte p-3">
              <svg viewBox="0 0 300 90" className="w-full" role="img" aria-label={`Verlauf ${goal.measure.label}`}>
                {series.map((s, n) => {
                  if (s.points.length < 2) return null
                  const xs = (i: number) => 10 + (i / (s.points.length - 1)) * 280
                  const ys = (v: number) => 80 - ((v - lo) / (hi - lo || 1)) * 70
                  return (
                    <g key={s.label} className={n === 0 ? 'text-akzent' : 'text-gedimmt'}>
                      <polyline fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" points={s.points.map((v, i) => `${xs(i)},${ys(v)}`).join(' ')} />
                      {s.points.map((v, i) => (
                        <circle key={i} cx={xs(i)} cy={ys(v)} r="2.5" fill="currentColor" />
                      ))}
                    </g>
                  )
                })}
              </svg>
              <div className="flex flex-wrap justify-between gap-x-4 text-[11px] text-gedimmt">
                <span>
                  {lo} bis {hi} {unit} · {goal.measure.better === 'weniger' ? 'tiefer ist besser' : 'höher ist besser'}
                </span>
                {series.length > 1 && <span>{series.map((s, n) => `${n === 0 ? 'hell' : 'grau'}: ${s.label}`).join(' · ')}</span>}
              </div>
            </div>
          )}
          <ul className="karte divide-y divide-rand">
            {[...own].reverse().slice(0, 20).map((m) => (
              <li key={m.id} className="flex items-center gap-2 py-2 pl-4 pr-1 text-sm">
                <div className="min-w-0 flex-1">
                  <div className="tabular-nums">
                    <span className="font-semibold">
                      {m.value} {unit}
                    </span>
                    {(m.side || goal.measure.modes) && <span className="text-gedimmt"> · {[m.side, goal.measure.modes ? (m.mode ?? 'passiv') : undefined].filter(Boolean).join(', ')}</span>}
                  </div>
                  <div className="text-xs text-gedimmt">
                    {formatDayTime(new Date(m.at))}
                    {m.note ? ` · ${m.note}` : ''}
                  </div>
                </div>
                <button type="button" aria-label={`Messwert ${m.value} ${unit} löschen`} onClick={() => void deleteFlexMeasure(db, m.id)} className="flex h-10 w-10 shrink-0 items-center justify-center text-gedimmt active:opacity-70">
                  <Trash2 size={16} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="text-xs text-gedimmt">Meilensteine, Messweise und Voraussetzungen sind nicht von einer Trainerin oder einem Trainer geprüft.</p>
    </div>
  )
}
