import { inSeedOrder } from '../../sports/flex.ts'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, ChevronDown, Plus, Sparkles, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useExerciseMap, useProfile, useSettings, useTargets, useTemplates } from '../../db/hooks.ts'
import { db } from '../../db/schema.ts'
import { saveStandardPlan, sortStandard } from '../../db/week.ts'
import { estimateMinutes } from '../../engine/duration.ts'
import { proposeStandardWeek } from '../../engine/standardPlan.ts'
import { templateVolume } from '../../engine/volume.ts'
import { MODULE_BY_ID, type SportModule } from '../../sports/index.ts'
import { fixedSports } from '../../sports/fixed.ts'
import { toEntries, type Entry } from './standardEntries.ts'
import { templateOfKind } from '../../sports/profile.ts'
import type { Exercise, Settings, SportId, TrainingKind, VolumeTarget, WorkoutTemplate } from '../../types.ts'
import { LOCATION_LABEL, WEEKDAY_SHORT, formatSets } from '../../ui/labels.ts'
import VolumeBars from '../../ui/VolumeBars.tsx'
import { SportStripe, useSimple } from '../../ui/simple.tsx'

const WEEKDAYS = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag']
const MINUTE_CHOICES = [15, 20, 25, 30, 40, 45, 50, 60, 75, 90, 120]
const KIND_LABEL: Record<TrainingKind, string> = { kraft: 'Krafttraining', calisthenics: 'Calisthenics' }

function DayBadge({ entry }: { entry: Entry }) {
  return (
    <span className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-2xl bg-hoch text-sm font-bold leading-tight">
      {WEEKDAY_SHORT[entry.weekday]}
      <span className="text-[10px] font-normal text-gedimmt">{entry.time}</span>
    </span>
  )
}

/** Schritt 1: wann, was, wo und wie lange. Welches Workout es wird, entscheidet Schritt 2. */
function TimeCard({
  entry,
  open,
  sports,
  onToggle,
  onChange,
  onSecond,
  onDelete,
  flexWorkouts,
  trainingName,
  trainingOption,
  split,
}: {
  entry: Entry
  open: boolean
  sports: SportModule[]
  /** wie ein Termin mit Übungen heißt: „Training", ohne Kraftsport im Profil „Calisthenics" */
  trainingName: string
  trainingOption: string
  /** Kraft und Calisthenics im Profil: beide stehen einzeln zur Wahl */
  split: boolean
  /** Flexibility-Workouts, die sich an einem Flexibility-Termin fest eintragen lassen */
  flexWorkouts: WorkoutTemplate[]
  onToggle: () => void
  onChange: (patch: Partial<Entry>) => void
  /** legt einen zweiten Eintrag am selben Tag an */
  onSecond: () => void
  onDelete: () => void
}) {
  const module = entry.sport ? MODULE_BY_ID.get(entry.sport) : undefined
  // einfache Ansicht: Farbstreifen der Sportart, Namen brechen um statt abgeschnitten zu werden
  const simple = useSimple()
  return (
    <li className={`karte ${open ? 'border-akzent' : ''}`}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3 px-4 py-3 text-left active:opacity-70">
        <DayBadge entry={entry} />
        {simple && <SportStripe sport={entry.sport || entry.kind || undefined} />}
        <span className="min-w-0 flex-1">
          <span className={`block font-semibold ${simple ? 'break-words' : 'truncate'}`}>{module ? module.name : `${split && entry.kind ? KIND_LABEL[entry.kind] : trainingName} ${LOCATION_LABEL[entry.location]}`}</span>
          <span className="block text-xs text-gedimmt">
            {module ? '' : 'bis '}
            {entry.minutes} Min.
          </span>
        </span>
        <ChevronDown size={18} className={`shrink-0 text-gedimmt ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {open && (
        <div className="space-y-2 border-t border-rand p-4">
          <label className="block space-y-1">
            <span className="text-xs text-gedimmt">Was</span>
            <select
              className="feld"
              value={entry.sport || (split && entry.kind ? `kind:${entry.kind}` : '')}
              onChange={(e) => {
                const value = e.target.value
                if (value.startsWith('kind:') || value === '') {
                  const kind = value.slice(5) as TrainingKind | ''
                  // Calisthenics-Workouts sind für zu Hause hinterlegt
                  onChange({ sport: '', kind, templateId: '', ...(entry.sport ? { minutes: 40 } : {}), ...(kind === 'calisthenics' ? { location: 'home' as const } : {}) })
                  return
                }
                const sport = value as SportId
                // übliche Dauer der Sportart als Ausgangswert
                onChange({ sport, kind: '', templateId: '', minutes: MODULE_BY_ID.get(sport)?.activity?.defaultMinutes ?? 15 })
              }}
            >
              {split && <option value="kind:kraft">Krafttraining (Workout mit Übungen)</option>}
              {split && <option value="kind:calisthenics">Calisthenics (Workout mit Übungen)</option>}
              <option value="">{trainingOption}</option>
              {sports.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block space-y-1">
              <span className="text-xs text-gedimmt">Wochentag</span>
              <select className="feld" value={entry.weekday} onChange={(e) => onChange({ weekday: Number(e.target.value) })}>
                {WEEKDAYS.map((d, i) => (
                  <option key={d} value={i + 1}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-gedimmt">Uhrzeit</span>
              <input type="time" className="feld" value={entry.time} onChange={(e) => onChange({ time: e.target.value || entry.time })} />
            </label>
          </div>
          {!entry.sport && !(split && entry.kind === 'calisthenics') && (
            <div className="flex rounded-2xl bg-hoch p-1" role="group" aria-label="Ort">
              {(['gym', 'home'] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  aria-pressed={entry.location === l}
                  onClick={() => entry.location !== l && onChange({ location: l, templateId: '' })}
                  className={`min-h-10 flex-1 rounded-xl text-sm font-semibold ${entry.location === l ? 'bg-akzent text-grund' : 'text-gedimmt'}`}
                >
                  {LOCATION_LABEL[l]}
                </button>
              ))}
            </div>
          )}
          <label className="block space-y-1">
            <span className="text-xs text-gedimmt">{entry.sport ? 'Dauer' : 'Zeit, die du höchstens hast'}</span>
            <select className="feld" value={entry.minutes} onChange={(e) => onChange({ minutes: Number(e.target.value) })}>
              {[...new Set([...MINUTE_CHOICES, entry.minutes])]
                .sort((a, b) => a - b)
                .map((m) => (
                  <option key={m} value={m}>
                    {m} Min.
                  </option>
                ))}
            </select>
          </label>
          {entry.sport === 'stretching' && flexWorkouts.length > 0 && (
            <label className="block space-y-1">
              <span className="text-xs text-gedimmt">Workout an diesem Termin</span>
              <select className="feld" aria-label="Flexibility-Workout an diesem Termin" value={flexWorkouts.some((t) => t.id === entry.templateId) ? entry.templateId : ''} onChange={(e) => onChange({ templateId: e.target.value })}>
                <option value="">Die App wählt (reihum nach deinen Zielen)</option>
                {flexWorkouts.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button type="button" onClick={onSecond} className="taste w-full">
            <Plus size={16} aria-hidden /> Zweites Training an diesem Tag
          </button>
          <button type="button" onClick={onDelete} className="taste-gefahr w-full">
            <Trash2 size={16} aria-hidden /> Eintrag entfernen
          </button>
        </div>
      )}
    </li>
  )
}

/** Schritt 2: das Workout eines Trainingstermins, vorgeschlagen oder selbst gewählt. */
function WorkoutCard({
  entry,
  templates,
  gains,
  proposed,
  minutesOf,
  onPick,
  split,
}: {
  split: boolean
  entry: Entry
  templates: WorkoutTemplate[]
  /** was das gewählte Workout je Zielgruppe an Sätzen bringt, größtes zuerst */
  gains: [string, number][]
  /** kommt aus dem Vorschlag der App und wurde nicht von Hand geändert */
  proposed: boolean
  minutesOf: (t: WorkoutTemplate) => number
  onPick: (templateId: string) => void
}) {
  const template = templates.find((t) => t.id === entry.templateId)
  const need = template ? minutesOf(template) : 0
  const simple = useSimple()
  const kind = split && entry.kind ? entry.kind : undefined
  const here = templates.filter((t) => t.location === entry.location && templateOfKind(t, kind))
  const other = entry.location === 'gym' ? 'home' : 'gym'
  const elsewhere = here.length === 0 && templates.some((t) => t.location === other && templateOfKind(t, kind))
  return (
    <li className="karte space-y-3 p-4">
      <div className="flex items-center gap-3">
        <DayBadge entry={entry} />
        {simple && <SportStripe sport={template?.sport ?? kind} />}
        <div className="min-w-0 flex-1">
          {proposed && template && <div className="text-[11px] font-bold uppercase tracking-wider text-akzent">Vorschlag</div>}
          <div className={`font-semibold ${simple ? 'break-words' : 'truncate'}`}>{template ? template.name : kind ? `Die App wählt jede Woche neu (${KIND_LABEL[kind]})` : 'Die App wählt jede Woche neu'}</div>
          <div className="text-xs text-gedimmt">
            {LOCATION_LABEL[entry.location]}
            {template ? ` · ca. ${need} Min. · ${template.exercises.length} Übungen` : ` · bis ${entry.minutes} Min.`}
          </div>
        </div>
      </div>
      {gains.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {gains.map(([label, sets]) => (
            <span key={label} className="chip">
              {label} +{formatSets(sets)}
            </span>
          ))}
        </div>
      )}
      {template && need > entry.minutes && (
        <p className="text-xs text-gelb">
          Braucht etwa {need} Min., du hast {entry.minutes}. Die App kürzt es an dem Tag.
        </p>
      )}
      {elsewhere && (
        <p className="text-xs text-gelb">
          Für „{LOCATION_LABEL[entry.location]}" gibt es in deinem Profil keine Workouts. Stelle den Termin oben auf „{LOCATION_LABEL[other]}", dann stehen sie hier zur Auswahl.
        </p>
      )}
      <select aria-label={`Workout am ${WEEKDAYS[entry.weekday - 1]}`} className="feld" value={entry.templateId} onChange={(e) => onPick(e.target.value)}>
        <option value="">Die App wählt jede Woche neu</option>
        {here.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name} (ca. {minutesOf(t)} Min.)
          </option>
        ))}
      </select>
    </li>
  )
}

export default function StandardPlanPage() {
  const templates = useTemplates()
  const exercises = useExerciseMap()
  const targets = useTargets()
  const settings = useSettings()
  const stored = useLiveQuery(async () => (await db.availabilityTemplates.toArray()).find((a) => a.isDefault)?.slots ?? [], [])
  if (!templates || !exercises || !targets || !settings || !stored) return null
  return <Editor initial={toEntries(stored, templates, !!settings.standardCustom)} templates={templates} exercises={exercises} targets={targets} settings={settings} />
}

/** Der Standardplan als Schritt der Einrichtung: fängt leer an, solange noch kein eigener Plan gespeichert ist. */
export function StandardPlanSetup({ onSaved }: { onSaved: () => void }) {
  const templates = useTemplates()
  const exercises = useExerciseMap()
  const targets = useTargets()
  const settings = useSettings()
  const stored = useLiveQuery(async () => (await db.availabilityTemplates.toArray()).find((a) => a.isDefault)?.slots ?? [], [])
  if (!templates || !exercises || !targets || !settings || !stored) return null
  const initial = settings.standardCustom ? toEntries(stored, templates, true) : []
  return <Editor initial={initial} templates={templates} exercises={exercises} targets={targets} settings={settings} onSaved={onSaved} />
}

/** Füllt sich einmal aus dem gespeicherten Stand; danach gehört die Liste der Bearbeitung. Mit `onSaved` eingebettet (ohne Kopf, ohne Sprung zur Woche). */
function Editor({ initial, templates, exercises, targets, settings, onSaved }: { initial: Entry[]; templates: WorkoutTemplate[]; exercises: Map<string, Exercise>; targets: VolumeTarget[]; settings: Settings; onSaved?: () => void }) {
  const navigate = useNavigate()
  const profile = useProfile()
  const [entries, setEntries] = useState<Entry[]>(initial)
  const [openKey, setOpenKey] = useState<number | null>(null)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  // welche Workouts aus dem letzten Vorschlag stammen; verfällt, sobald man eines selbst ändert
  const [fromApp, setFromApp] = useState<Record<number, boolean>>({})
  const [proposed, setProposed] = useState(false)

  const sports = useMemo(() => fixedSports(profile), [profile])
  // Calisthenics ist ein Training mit Übungen und steht deshalb nicht als eigene Sportart in der Liste „Was"
  const cali = !!profile?.some((p) => p.sport === 'calisthenics')
  const kraft = !profile || profile.some((p) => p.sport === 'kraft')
  const trainingName = cali && !kraft ? 'Calisthenics' : 'Training'
  const split = cali && kraft
  const trainingOption = cali ? (kraft ? 'Kraft oder Calisthenics (die App wählt)' : 'Calisthenics (Workout mit Übungen)') : 'Training (Workout mit Übungen)'
  // ohne Gym-Workouts im Profil (nur Calisthenics) fängt ein neuer Eintrag zu Hause an
  const startLocation = templates.some((t) => t.location === 'gym') ? 'gym' : 'home'
  const flexWorkouts = useLiveQuery(async () => inSeedOrder((await db.templates.toArray()).filter((t) => t.sport === 'stretching')), [])
  const sorted = useMemo(() => sortStandard(entries), [entries])
  const trainings = sorted.filter((e) => !e.sport)
  const chosen = useMemo(() => sorted.flatMap((e) => (e.sport ? [] : templates.filter((t) => t.id === e.templateId))), [sorted, templates])
  const volume = useMemo(() => templateVolume(chosen, exercises, targets), [chosen, exercises, targets])

  const factor = settings.durationFactor ?? 1
  const minutesOf = (t: WorkoutTemplate) => estimateMinutes(t, exercises, factor)
  const gainsOf = (templateId: string): [string, number][] => {
    const t = templates.find((x) => x.id === templateId)
    if (!t) return []
    const groups = templateVolume([t], exercises, targets).groups
    return targets
      .map((g): [string, number] => [g.label, groups[g.id] ?? 0])
      .filter(([, sets]) => sets > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
  }
  const free = trainings.filter((e) => !e.templateId).length
  const short = targets.filter((t) => (volume.groups[t.id] ?? 0) < t.targetMin)
  // zwei Trainings an einem Tag gehen; nur dieselbe Art zur selben Uhrzeit ließe sich nicht auseinanderhalten
  const clash = sorted.find((e, i) => sorted.some((o, j) => j < i && o.weekday === e.weekday && o.sport === e.sport && o.time === e.time))

  function patch(key: number, change: Partial<Entry>) {
    setEntries((list) => list.map((e) => (e.key === key ? { ...e, ...change } : e)))
    setDirty(true)
  }

  function addOn(weekday: number, time = '18:00') {
    const key = Math.max(-1, ...entries.map((e) => e.key)) + 1
    setEntries([...entries, { key, sport: '', weekday, time, location: startLocation, minutes: 40, templateId: '', kind: '' }])
    setOpenKey(key)
    setDirty(true)
  }

  /** Tag antippen: ohne Eintrag kommt einer dazu, sonst klappt der erste auf. */
  function tapDay(weekday: number) {
    const first = sorted.find((e) => e.weekday === weekday)
    if (first) setOpenKey(openKey === first.key ? null : first.key)
    else addOn(weekday)
  }

  function propose() {
    const result = proposeStandardWeek({
      entries: sorted.map((e) => ({ weekday: e.weekday, time: e.time, location: e.location, maxMinutes: e.minutes, ...(e.sport ? { sport: e.sport } : split && e.kind ? { kind: e.kind } : {}) })),
      exercises,
      templates,
      targets,
      settings,
    })
    const next: Record<number, boolean> = {}
    const picked = new Map<number, string>()
    sorted.forEach((e, i) => {
      const p = result[i]
      if (!p) return
      picked.set(e.key, p.templateId ?? '')
      if (p.templateId) next[e.key] = true
    })
    setEntries((list) => list.map((e) => (picked.has(e.key) ? { ...e, templateId: picked.get(e.key)! } : e)))
    setFromApp(next)
    setProposed(true)
    setOpenKey(null)
    setDirty(true)
  }

  async function save() {
    setSaving(true)
    await saveStandardPlan(
      db,
      sorted.map((e) => ({ weekday: e.weekday, time: e.time, location: e.location, maxMinutes: e.minutes, ...(e.sport ? { sport: e.sport } : split && e.kind ? { kind: e.kind } : {}), ...(e.templateId ? { templateId: e.templateId } : {}) })),
    )
    if (onSaved) onSaved()
    else navigate('/woche')
  }

  return (
    <div className="space-y-6">
      {!onSaved && (
        <div>
          <Link to="/plan" className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-gedimmt">
            <ArrowLeft size={18} aria-hidden /> Plan
          </Link>
          <h1 className="text-2xl font-bold">Standardplan</h1>
          <p className="mt-1 text-sm text-gedimmt">Deine normale Woche in zwei Schritten: Erst sagst du, wann du was machen kannst. Dann schlägt die App die passenden Workouts vor.</p>
        </div>
      )}

      <section className="space-y-3">
        <h2 className="ueberschrift">1. Wann kannst du was?</h2>
        <div className="flex gap-1.5" role="group" aria-label="Wochentage">
          {[1, 2, 3, 4, 5, 6, 7].map((d) => {
            const count = sorted.filter((e) => e.weekday === d).length
            return (
              <button
                key={d}
                type="button"
                onClick={() => tapDay(d)}
                aria-label={`${WEEKDAYS[d - 1]}: ${count === 0 ? 'Eintrag hinzufügen' : 'Eintrag öffnen'}`}
                className={`flex min-h-12 flex-1 flex-col items-center justify-center rounded-2xl text-sm font-bold ${count > 0 ? 'bg-akzent text-grund' : 'border border-rand bg-hoch text-gedimmt'}`}
              >
                {WEEKDAY_SHORT[d]}
                {count === 0 && <Plus size={12} aria-hidden />}
                {count > 1 && <span className="text-[10px] font-normal leading-none">{count}×</span>}
              </button>
            )
          })}
        </div>
        <p className="text-xs text-gedimmt">Tippe einen Tag an, um ihn dazuzunehmen. Dann stellst du ein: Training im Gym oder zu Hause, eine andere Sportart, Uhrzeit und wie viel Zeit du hast. Für zwei Trainings an einem Tag öffnest du den Eintrag und tippst auf „Zweites Training an diesem Tag".</p>
        <ul className="space-y-2">
          {sorted.map((e) => (
            <TimeCard
              key={e.key}
              entry={e}
              open={openKey === e.key}
              sports={sports}
              trainingName={trainingName}
              trainingOption={trainingOption}
              split={split}
              flexWorkouts={flexWorkouts ?? []}
              onToggle={() => setOpenKey(openKey === e.key ? null : e.key)}
              onChange={(change) => patch(e.key, change)}
              onSecond={() => addOn(e.weekday, e.time < '12:00' ? '18:00' : '07:00')}
              onDelete={() => {
                setEntries(entries.filter((x) => x.key !== e.key))
                setDirty(true)
              }}
            />
          ))}
        </ul>
        <button type="button" onClick={() => addOn([1, 2, 3, 4, 5, 6, 7].find((d) => !sorted.some((e) => e.weekday === d)) ?? 6)} className="taste w-full">
          <Plus size={18} aria-hidden /> Weiterer Eintrag
        </button>
        {sports.length === 0 && (
          <p className="text-xs text-gedimmt">
            Pole Dance, Tanzen oder Flexibility & Mobility einplanen? Wähle die Sportart zuerst im{' '}
            <Link to="/profil" className="underline">
              Profil
            </Link>
            .
          </p>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="ueberschrift">2. Workouts</h2>
        {trainings.length === 0 ? (
          <p className="karte p-4 text-sm text-gedimmt">Noch kein Trainingstermin. Nimm oben mindestens einen Tag mit „Training" dazu.</p>
        ) : (
          <>
            <button type="button" onClick={propose} className="taste-rahmen min-h-14 w-full text-base">
              <Sparkles size={18} aria-hidden /> {proposed ? 'Neu vorschlagen' : 'Workouts vorschlagen lassen'}
            </button>
            <p className="text-xs text-gedimmt">
              Die App verteilt Workouts so auf deine Termine, dass die Wochenziele je Muskelgruppe möglichst erreicht werden, die Zeit je Termin reicht und zwischen den Einheiten genug Erholung bleibt, auch nach deinen anderen Sportarten. Jeden Vorschlag kannst du ändern.{split ? ' Ob ein Termin Kraft oder Calisthenics wird, legst du oben unter „Was" fest.' : ''}
            </p>
            <ul className="space-y-2">
              {trainings.map((e) => (
                <WorkoutCard
                  key={e.key}
                  entry={e}
                  split={split}
                  templates={templates}
                  gains={gainsOf(e.templateId)}
                  proposed={!!fromApp[e.key]}
                  minutesOf={minutesOf}
                  onPick={(templateId) => {
                    patch(e.key, { templateId })
                    setFromApp((r) => ({ ...r, [e.key]: false }))
                  }}
                />
              ))}
            </ul>
          </>
        )}
      </section>

      {chosen.length > 0 && (
        <section className="space-y-3">
          <h2 className="ueberschrift">Was diese Woche an Sätzen bringt</h2>
          <div className="karte p-4">
            <p className={`mb-4 text-sm font-semibold ${short.length === 0 ? 'text-gruen' : ''}`}>
              {short.length === 0 ? 'Alle Wochenziele sind erreicht.' : `Unter Ziel: ${short.map((t) => t.label).join(', ')}.`}
            </p>
            <VolumeBars targets={targets} groups={volume.groups} direct={volume.direct} />
            <p className="mt-4 text-xs text-gedimmt">
              Gezählt sind die fest gewählten Workouts.
              {free > 0 ? ` ${free === 1 ? 'Ein Training' : `${free} Trainings`} wählt die App jede Woche neu: Sie füllt damit, was dann noch fehlt.` : ''}
              {short.length > 0 ? ' Mehr Termine oder mehr Zeit je Termin schließen die Lücken.' : ''} Andere Sportarten zählen nicht als Sätze, ihre Belastung berücksichtigt die App bei der Erholung.
            </p>
          </div>
        </section>
      )}

      <section className="space-y-2">
        {clash && (
          <p className="text-sm text-gelb">
            {WEEKDAYS[clash.weekday - 1]} hat zwei Einträge derselben Art zur selben Uhrzeit. Gib dem zweiten eine andere Uhrzeit, zum Beispiel morgens und abends.
          </p>
        )}
        <button type="button" onClick={() => void save()} disabled={!dirty || saving || !!clash} className="taste-akzent min-h-14 w-full text-base">
          {onSaved ? 'Plan speichern und weiter' : 'Standardplan speichern'}
        </button>
        <p className={`text-xs text-gedimmt ${onSaved ? 'hidden' : ''}`}>
          Gilt ab heute für diese und die nächste Woche und für alle Wochen danach. Vergangene Tage und eingetragene Trainings bleiben. Einzelne Termine, die du in diesen beiden Wochen von Hand geändert hast, werden dabei ersetzt.
        </p>
      </section>
    </div>
  )
}
