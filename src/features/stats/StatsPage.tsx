import { useLiveQuery } from 'dexie-react-hooks'
import { aiCall, useAiCall, useAiStatus } from '../../ai/client.ts'
import { ReviewAnswer } from '../../ai/contract.ts'
import { reviewFacts } from '../../ai/facts.ts'
import { deloadActive } from '../../engine/block.ts'
import { useMemo, useState } from 'react'
import { useExerciseMap, useNow, useSettings, useTargets, useTemplates } from '../../db/hooks.ts'
import { db } from '../../db/schema.ts'
import { countsForBlock } from '../../engine/block.ts'
import { formatKg } from '../../engine/progression.ts'
import { adherence, averageMuscleLoad, progression, skipAnalysis, weeklyVolume } from '../../engine/stats.ts'
import { blockProgress } from '../../engine/suggest.ts'
import { addDays, windowStart } from '../../engine/time.ts'
import { ampel, type Ampel } from '../../engine/volume.ts'
import BodyTab from './BodyTab.tsx'
import LineChart from '../../ui/LineChart.tsx'
import MuscleMap from '../../ui/MuscleMap.tsx'
import SportLoad from '../../ui/SportLoad.tsx'
import { sportTotals } from '../../engine/sportLoad.ts'
import { MODULE_BY_ID } from '../../sports/index.ts'
import type { SportId } from '../../types.ts'
import { FocusCard, sportColor, useSimple } from '../../ui/simple.tsx'
import VolumeBars from '../../ui/VolumeBars.tsx'
import { DAYPART_LABEL, LOCATION_LABEL, SKIP_REASON_LABEL, WEEKDAY_SHORT, formatSets } from '../../ui/labels.ts'

const CELL: Record<Ampel, string> = { gruen: 'bg-gruen/20 text-gruen', gelb: 'bg-gelb/20 text-gelb', rot: 'bg-rot/15 text-rot' }
const dateShort = (d: Date | string) => new Date(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' })
const percent = (q: number | undefined) => (q === undefined ? '–' : `${Math.round(q * 100)} %`)

type Period = 'week' | 'month' | 'block'
const PERIODS: [Period, string][] = [
  ['week', '7 Tage'],
  ['month', '4 Wochen'],
  ['block', 'Block'],
]

export default function StatsPage() {
  const now = useNow()
  const exercises = useExerciseMap()
  const targets = useTargets()
  const templates = useTemplates()
  const settings = useSettings()
  const data = useLiveQuery(async () => {
    const [logs, sessions, slots, skips] = await Promise.all([db.setLogs.toArray(), db.sessions.toArray(), db.slots.toArray(), db.skipEvents.toArray()])
    return { logs, sessions, slots, skips }
  }, [])
  const [exerciseId, setExerciseId] = useState<string | null>(null)
  const [period, setPeriod] = useState<Period>('month')
  const weights = useLiveQuery(() => db.bodyWeights.orderBy('date').toArray(), [])
  const [tab, setTab] = useState<'training' | 'koerper'>('training')
  const ai = useAiStatus()
  const review = useAiCall<ReviewAnswer>()
  const simple = useSimple()

  // Übungen mit Historie, die am häufigsten trainierten zuerst
  const trained = useMemo(() => {
    if (!data || !exercises) return []
    const sessions = new Map<string, Set<string>>()
    for (const l of data.logs) {
      if (l.isDeload) continue
      const set = sessions.get(l.exerciseId) ?? new Set()
      sessions.set(l.exerciseId, set.add(l.sessionId))
    }
    return [...sessions.entries()]
      .filter(([id]) => exercises.has(id) && !exercises.get(id)!.hidden)
      .sort((a, b) => b[1].size - a[1].size || exercises.get(a[0])!.name.localeCompare(exercises.get(b[0])!.name, 'de'))
      .map(([id, s]) => ({ exercise: exercises.get(id)!, sessions: s.size }))
  }, [data, exercises])

  if (!data || !exercises || !targets || !templates || !settings || !weights) return null

  const done = data.sessions.filter((s) => s.status !== 'running')
  const selected = exerciseId && exercises.has(exerciseId) ? exerciseId : trained[0]?.exercise.id
  const progress = selected ? progression(data.logs, selected) : undefined
  const selectedExercise = selected ? exercises.get(selected) : undefined
  const unit = selectedExercise?.unit === 'seconds' ? 'Sek.' : 'Wdh'

  const block = blockProgress(done.filter(countsForBlock).length, settings.blockLengthSessions)
  const blockSessions = done.filter((s) => countsForBlock(s) && s.blockNo === block.blockNo).sort((a, b) => (a.startedAt < b.startedAt ? -1 : 1))
  const periodStart =
    period === 'week' ? windowStart(now) : period === 'month' ? addDays(windowStart(now), -21) : blockSessions[0] ? new Date(blockSessions[0].startedAt) : windowStart(now)
  const running = new Set(data.sessions.filter((s) => s.status === 'running').map((s) => s.id))
  const logs = data.logs.filter((l) => !running.has(l.sessionId))
  const load = averageMuscleLoad(logs, exercises, periodStart, now)
  // Sport-Belastung im selben Zeitraum, wie die Sätze auf eine Woche gemittelt
  const sportWeeks = Math.max(1, (now.getTime() - periodStart.getTime()) / (7 * 24 * 3_600_000))
  const sport = sportTotals(done, settings, periodStart, now, weights[weights.length - 1]?.kg)
  const sportLoad = Object.fromEntries(Object.entries(sport.muscles).map(([m, v]) => [m, v / sportWeeks]))
  const sportDims = Object.fromEntries(Object.entries(sport.dimensions).map(([d, v]) => [d, v / sportWeeks]))

  const weeks = weeklyVolume(logs, exercises, targets, now, 6)
  const adh = adherence(data.slots.filter((s) => !s.sport), data.sessions.filter((s) => !s.activity), now)
  const skips = skipAnalysis(data.slots, done, data.skips, now)
  const templateName = (id: string) => templates.find((t) => t.id === id)?.name ?? 'Gelöschte Vorlage'
  // Einfache Ansicht: Zusammenfassung der laufenden Kalenderwoche aus denselben Daten wie die Tabelle „Volumen pro Woche"
  const thisWeek = weeks[weeks.length - 1]
  const weekDone = thisWeek ? done.filter((s) => s.status === 'completed' && new Date(s.startedAt) >= thisWeek.weekStart) : []
  const sessionMinutes = (s: (typeof done)[number]) =>
    s.activity?.minutes ?? (s.endedAt ? Math.max(0, Math.round((new Date(s.endedAt).getTime() - new Date(s.startedAt).getTime()) / 60_000)) : 0)
  const weekMinutes = weekDone.reduce((sum, s) => sum + sessionMinutes(s), 0)
  const weekIds = new Set(weekDone.map((s) => s.id))
  const weekSets = logs.filter((l) => weekIds.has(l.sessionId)).length
  const sportMinutes = new Map<SportId, number>()
  for (const s of weekDone) {
    const sportId: SportId = s.sport ?? templates.find((t) => t.id === s.templateId)?.sport ?? 'kraft'
    sportMinutes.set(sportId, (sportMinutes.get(sportId) ?? 0) + sessionMinutes(s))
  }
  const sportRows = [...sportMinutes.entries()].filter(([, m]) => m > 0).sort((a, b) => b[1] - a[1])
  const sportMax = Math.max(1, ...sportRows.map(([, m]) => m))
  const adhMax = Math.max(1, ...adh.weeks.map((x) => Math.max(x.planned, x.done)))

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Stats</h1>

      <div className="grid grid-cols-2 gap-1 rounded-full border border-rand bg-hoch p-1" role="tablist" aria-label="Bereich">
        {(
          [
            ['training', 'Training'],
            ['koerper', 'Körper'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={`min-h-10 rounded-full text-sm font-semibold ${tab === id ? 'bg-akzent text-grund' : 'text-gedimmt'}`} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'koerper' && <BodyTab weights={weights} />}

      {tab === 'training' && (
        <>

      {simple && thisWeek && (
        <>
          <FocusCard label={`Diese Woche, seit ${dateShort(thisWeek.weekStart)}`} title={weekDone.length === 0 ? 'Noch kein Training' : `${weekDone.length} ${weekDone.length === 1 ? 'Einheit' : 'Einheiten'}`}>
            {weekDone.length > 0 && (
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div>
                  <div className="text-2xl font-semibold tabular-nums">{weekMinutes} Min.</div>
                  <div className="text-sm">Trainingszeit</div>
                </div>
                <div>
                  <div className="text-2xl font-semibold tabular-nums">{weekSets}</div>
                  <div className="text-sm">{weekSets === 1 ? 'Satz' : 'Sätze'} geloggt</div>
                </div>
              </div>
            )}
          </FocusCard>

          <section className="space-y-3">
            <h2 className="ueberschrift">Sätze je Muskelgruppe, diese Woche</h2>
            <div className="karte space-y-3 p-4">
              <VolumeBars targets={targets} groups={thisWeek.volume.groups} direct={thisWeek.volume.direct} />
              <p className="text-xs text-gedimmt">Grün: Ziel erreicht. Orange: über dem Minimum. Rot: darunter. Der dicke Strich ist das Ziel.</p>
            </div>
          </section>

          {sportRows.length > 0 && (
            <section className="space-y-3">
              <h2 className="ueberschrift">Zeit je Sportart, diese Woche</h2>
              <ul className="karte space-y-3 p-4">
                {sportRows.map(([sportId, minutes]) => (
                  <li key={sportId}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span>{MODULE_BY_ID.get(sportId)?.name ?? sportId}</span>
                      <span className="tabular-nums text-gedimmt">{minutes} Min.</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-hoch">
                      <div className="h-full rounded-full" style={{ width: `${(minutes / sportMax) * 100}%`, backgroundColor: sportColor(sportId) }} />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      {ai.configured && (
        <section className="space-y-3">
          <h2 className="ueberschrift">Wochenrückblick (KI)</h2>
          <div className="karte space-y-3 p-4">
            {review.data && (
              <>
                <p className="text-sm">{review.data.fazit}</p>
                <p className="text-sm">
                  <span className="font-semibold">Tipp: </span>
                  {review.data.tipp}
                </p>
              </>
            )}
            {review.error && <p className="text-sm text-rot">{review.error}</p>}
            <button
              type="button"
              className="taste w-full"
              disabled={!ai.online || review.busy}
              onClick={() =>
                void review.run(() =>
                  aiCall('/api/rueckblick', ReviewAnswer, {
                    facts: reviewFacts({ now, logs, sessions: data.sessions, skips: data.skips, slots: data.slots, exercises, targets, templateName, block, deload: deloadActive(settings, now) }),
                  }),
                )
              }
            >
              {review.busy ? 'Claude schreibt …' : review.data ? 'Neu schreiben' : 'Die letzten 7 Tage zusammenfassen'}
            </button>
            {!ai.online && <p className="text-xs text-gedimmt">Kein Netz: Die KI pausiert.</p>}
          </div>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="ueberschrift">Progression pro Übung</h2>
        {!progress || !selectedExercise || progress.points.length === 0 ? (
          <p className="karte p-4 text-sm text-gedimmt">Noch keine Sätze geloggt. Nach dem ersten Training siehst du hier den Verlauf je Übung.</p>
        ) : (
          <div className="karte space-y-4 p-4">
            <label className="block">
              <span className="sr-only">Übung</span>
              <select className="feld" value={selected} onChange={(e) => setExerciseId(e.target.value)}>
                {trained.map(({ exercise, sessions }) => (
                  <option key={exercise.id} value={exercise.id}>
                    {exercise.name} ({sessions}×)
                  </option>
                ))}
              </select>
            </label>
            <LineChart
              label={`Verlauf ${selectedExercise.name}`}
              unit={progress.mode === 'weight' ? 'kg' : `${unit} gesamt`}
              from={dateShort(progress.points[0].date)}
              to={dateShort(progress.points[progress.points.length - 1].date)}
              marks={progress.points.map((p) => p.isPR)}
              series={
                progress.mode === 'weight'
                  ? [
                      { label: 'Gewicht (schwerster Satz)', color: '#4AA3FF', values: progress.points.map((p) => p.weightKg) },
                      ...(progress.points.some((p) => p.est1RM !== undefined)
                        ? [{ label: 'geschätztes 1RM', color: '#F0894E', dashed: true, values: progress.points.map((p) => p.est1RM) }]
                        : []),
                    ]
                  : [{ label: `${unit} gesamt`, color: '#4AA3FF', values: progress.points.map((p) => p.totalReps) }]
              }
            />
            {progress.points.length === 1 && <p className="text-xs text-gedimmt">Erst eine Einheit: Die Linie entsteht ab dem zweiten Mal.</p>}
            <ul className="divide-y divide-rand text-sm">
              {[...progress.points]
                .reverse()
                .slice(0, 5)
                .map((p) => (
                  <li key={p.date} className="flex items-center justify-between gap-3 py-1.5">
                    <span className="text-gedimmt">{dateShort(p.date)}</span>
                    <span className="tabular-nums">
                      {p.weightKg > 0 ? `${formatKg(p.weightKg)} kg × ${p.reps}` : `${p.totalReps} ${unit} gesamt`}
                      {p.est1RM !== undefined && <span className="text-gedimmt"> · 1RM ≈ {formatKg(p.est1RM)}</span>}
                      {p.isPR && <span className="ml-1.5 rounded bg-[#F6CB85]/20 px-1.5 py-0.5 text-[11px] font-semibold text-[#F6CB85]">PR</span>}
                    </span>
                  </li>
                ))}
            </ul>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="ueberschrift">Belastung</h2>
          <div className="flex shrink-0 rounded-lg bg-hoch p-0.5" role="group" aria-label="Zeitraum">
            {PERIODS.map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={period === id}
                onClick={() => setPeriod(id)}
                className={`min-h-9 rounded-md px-3 text-xs font-semibold ${period === id ? 'bg-akzent text-grund' : 'text-gedimmt'}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="karte p-4">
          <MuscleMap muscles={load} targets={targets} sport={sportLoad} />
          <p className="mt-3 text-xs text-gedimmt">
            {period === 'week'
              ? 'Sätze der letzten 7 Tage.'
              : `Sätze pro Woche im Schnitt seit ${dateShort(periodStart)}${period === 'block' ? ` (Block ${block.blockNo})` : ''}`}
          </p>
        </div>
      </section>

      {sport.count > 0 && (
        <section className="space-y-3">
          <h2 className="ueberschrift">Belastung durch Sport</h2>
          <div className="karte space-y-3 p-4">
            <p className="text-sm tabular-nums">
              {sport.count} {sport.count === 1 ? 'Einheit' : 'Einheiten'}, {sport.minutes} Min.
              {sport.kcalActive > 0 ? `, ca. ${sport.kcalActive} kcal aktiv (${sport.kcalTotal} gesamt)` : ''} seit {dateShort(periodStart).replace(/\.$/, '')}.
            </p>
            <SportLoad muscles={sportLoad} dimensions={sportDims} />
            {period !== 'week' && <p className="text-xs text-gedimmt">Die Balken zeigen den Schnitt pro Woche.</p>}
          </div>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="ueberschrift">Volumen pro Woche</h2>
        <div className="karte p-3">
          <table className="w-full table-fixed border-separate border-spacing-1 text-center text-xs tabular-nums">
            <thead>
              <tr className="text-[11px] text-gedimmt">
                <th className="w-[30%] text-left font-normal">Woche ab</th>
                {weeks.map((w) => (
                  <th key={w.weekStart.toISOString()} className="font-normal">
                    {dateShort(w.weekStart)}
                  </th>
                ))}
                <th className="font-normal">Ziel</th>
              </tr>
            </thead>
            <tbody>
              {targets.map((t) => (
                <tr key={t.id}>
                  <th className="truncate text-left text-xs font-normal">{t.label}</th>
                  {weeks.map((w) => {
                    const sets = w.volume.groups[t.id] ?? 0
                    return (
                      <td key={w.weekStart.toISOString()} className={`rounded py-1.5 ${w.sessions === 0 ? 'bg-white/5 text-gedimmt' : CELL[ampel(sets, t)]}`}>
                        {w.sessions === 0 ? '·' : formatSets(sets)}
                      </td>
                    )
                  })}
                  <td className="text-gedimmt">{t.targetMin}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 px-1 text-xs text-gedimmt">
            Harte Sätze je Kalenderwoche. Grün: Ziel erreicht, orange: über dem Minimum, rot: darunter. Die letzte Spalte läuft noch.
          </p>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="ueberschrift">Adhärenz</h2>
        <div className="karte space-y-4 p-4">
          <div className="grid grid-cols-3 gap-2 text-center">
            {(
              [
                [percent(adh.quote4), 'Termine gehalten, 4 Wochen'],
                [percent(adh.quote12), 'Termine gehalten, 12 Wochen'],
                [String(adh.streak), `${adh.streak === 1 ? 'Woche' : 'Wochen'} in Folge mit 4+ Trainings`],
              ] as const
            ).map(([value, label]) => (
              <div key={label}>
                <div className="text-2xl font-bold tabular-nums">{value}</div>
                <div className="mt-0.5 text-[11px] leading-tight text-gedimmt">{label}</div>
              </div>
            ))}
          </div>
          <div>
            <div className="mb-1 flex justify-between text-xs">
              <span>Block {block.blockNo}</span>
              <span className="tabular-nums text-gedimmt">
                {block.done}/{block.length} Trainings
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-hoch">
              <div className="h-full rounded-full bg-anlauf" style={{ width: `${(block.done / block.length) * 100}%` }} />
            </div>
          </div>
          {adh.weeks.length > 0 && (
            <div>
              <div className="flex items-end gap-1.5" role="img" aria-label="Trainingstage je Woche gegen Termine">
                {adh.weeks.map((w) => (
                  <div key={w.weekStart.toISOString()} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                    <div className="text-[11px] tabular-nums text-gedimmt">
                      {w.done}/{w.planned}
                    </div>
                    <div className="relative w-full overflow-hidden rounded bg-hoch" style={{ height: `${(Math.max(w.planned, w.done) / adhMax) * 56 + 4}px` }}>
                      <div className="absolute inset-x-0 bottom-0 bg-akzent" style={{ height: `${(w.done / Math.max(w.planned, w.done, 1)) * 100}%` }} />
                    </div>
                    <div className="text-[10px] text-gedimmt">{dateShort(w.weekStart)}</div>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-xs text-gedimmt">Trainingstage (blau) gegen Termine je Woche.</p>
            </div>
          )}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="ueberschrift">Ausfälle, letzte 12 Wochen</h2>
        <div className="karte space-y-4 p-4">
          <p className="text-sm">{skips.summary}</p>
          {skips.failed > 0 && (
            <div className="grid grid-cols-2 gap-x-4 gap-y-4 text-sm">
              {(
                [
                  ['Wann', skips.bySlot.map((c) => [`${WEEKDAY_SHORT[c.key.weekday]} ${DAYPART_LABEL[c.key.daypart]}`, `${c.count} von ${c.total}`])],
                  ['Wo', skips.byLocation.map((c) => [LOCATION_LABEL[c.key], `${c.count} von ${c.total}`])],
                  ['Warum', skips.byReason.map((c) => [SKIP_REASON_LABEL[c.key], `${c.count}×`])],
                  ['Welches Workout', skips.byTemplate.map((c) => [templateName(c.key), `${c.count}×`])],
                ] as [string, string[][]][]
              ).map(([title, rows]) => (
                <div key={title} className="min-w-0">
                  <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-gedimmt">{title}</div>
                  {rows.length === 0 ? (
                    <div className="text-xs text-gedimmt">ohne Angabe</div>
                  ) : (
                    <ul className="space-y-0.5">
                      {rows.slice(0, 4).map(([name, value]) => (
                        <li key={name} className="flex justify-between gap-2">
                          <span className="min-w-0 truncate">{name}</span>
                          <span className="shrink-0 tabular-nums text-gedimmt">{value}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

        </>
      )}
    </div>
  )
}
