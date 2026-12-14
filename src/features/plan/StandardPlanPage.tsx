import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, ChevronDown, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useExerciseMap, useProfile, useSettings, useTargets, useTemplates } from '../../db/hooks.ts'
import { db } from '../../db/schema.ts'
import { saveStandardPlan, sortStandard } from '../../db/week.ts'
import { estimateMinutes } from '../../engine/duration.ts'
import { templateVolume } from '../../engine/volume.ts'
import { MODULE_BY_ID, type SportModule } from '../../sports/index.ts'
import { fixedSports } from '../../sports/fixed.ts'
import type { AvailabilitySlot, Exercise, Location, Settings, SportId, VolumeTarget, WorkoutTemplate } from '../../types.ts'
import { LOCATION_LABEL, WEEKDAY_SHORT } from '../../ui/labels.ts'
import VolumeBars from '../../ui/VolumeBars.tsx'

const WEEKDAYS = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag']
const MINUTE_CHOICES = [15, 20, 25, 30, 40, 45, 50, 60, 75, 90, 120]

interface Entry {
  key: number
  /** '' = Training mit Übungen; sonst fester Termin dieser Sportart */
  sport: SportId | ''
  weekday: number
  time: string
  location: Location
  minutes: number
  /** '' = die App wählt das Workout */
  templateId: string
}

/**
 * Die gespeicherte Standardwoche als Einträge. Solange der Plan noch nie selbst zusammengestellt wurde,
 * stehen die Workouts des eingebauten Standardplans an ihren Wochentagen, damit man vom Ist-Stand aus ändert.
 */
function toEntries(slots: AvailabilitySlot[], templates: WorkoutTemplate[], custom: boolean): Entry[] {
  const used = new Set<string>()
  return sortStandard(slots).map((s, key) => {
    let templateId = s.templateId && templates.some((t) => t.id === s.templateId) ? s.templateId : ''
    if (!custom && !s.sport && !templateId) {
      const match = templates.find((t) => t.isStandard && t.preferredSlot?.weekday === s.weekday && t.location === s.location && !used.has(t.id))
      if (match) {
        used.add(match.id)
        templateId = match.id
      }
    }
    return { key, sport: s.sport ?? '', weekday: s.weekday, time: s.time, location: s.location, minutes: s.maxMinutes, templateId }
  })
}

function EntryCard({
  entry,
  open,
  templates,
  sports,
  minutesOf,
  onToggle,
  onChange,
  onDelete,
}: {
  entry: Entry
  open: boolean
  templates: WorkoutTemplate[]
  sports: SportModule[]
  minutesOf: (t: WorkoutTemplate) => number
  onToggle: () => void
  onChange: (patch: Partial<Entry>) => void
  onDelete: () => void
}) {
  const module = entry.sport ? MODULE_BY_ID.get(entry.sport) : undefined
  const template = templates.find((t) => t.id === entry.templateId)
  const title = module ? module.name : template ? template.name : 'Training, die App wählt'
  const need = template ? minutesOf(template) : 0
  const here = templates.filter((t) => t.location === entry.location)
  const other = templates.filter((t) => t.location !== entry.location)
  const option = (t: WorkoutTemplate) => (
    <option key={t.id} value={t.id}>
      {t.name} (ca. {minutesOf(t)} Min.)
    </option>
  )
  return (
    <li className={`karte ${open ? 'border-akzent' : ''}`}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3 px-4 py-3 text-left active:opacity-70">
        <span className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-2xl bg-hoch text-sm font-bold leading-tight">
          {WEEKDAY_SHORT[entry.weekday]}
          <span className="text-[10px] font-normal text-gedimmt">{entry.time}</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{title}</span>
          <span className="block text-xs text-gedimmt">
            {module ? 'fester Termin' : LOCATION_LABEL[entry.location]} · {module ? '' : 'max. '}
            {entry.minutes} Min.
          </span>
        </span>
        <ChevronDown size={18} className={`shrink-0 text-gedimmt ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {open && (
        <div className="space-y-2 border-t border-rand p-4">
          <label className="block space-y-1">
            <span className="text-xs text-gedimmt">Was</span>
            <select className="feld" value={entry.sport} onChange={(e) => {
                const sport = e.target.value as SportId | ''
                // übliche Dauer der Sportart als Ausgangswert
                const minutes = sport ? (MODULE_BY_ID.get(sport)?.activity?.defaultMinutes ?? 15) : 40
                onChange({ sport, templateId: '', minutes })
              }}>
              <option value="">Training (Workout mit Übungen)</option>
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
          {!entry.sport && (
            <>
              <div className="flex rounded-2xl bg-hoch p-1" role="group" aria-label="Ort">
                {(['gym', 'home'] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    aria-pressed={entry.location === l}
                    onClick={() => onChange({ location: l, templateId: template && template.location !== l ? '' : entry.templateId })}
                    className={`min-h-10 flex-1 rounded-xl text-sm font-semibold ${entry.location === l ? 'bg-akzent text-grund' : 'text-gedimmt'}`}
                  >
                    {LOCATION_LABEL[l]}
                  </button>
                ))}
              </div>
              <label className="block space-y-1">
                <span className="text-xs text-gedimmt">Workout</span>
                <select
                  className="feld"
                  value={entry.templateId}
                  onChange={(e) => {
                    const t = templates.find((x) => x.id === e.target.value)
                    // das Workout bringt seinen Ort mit; die Zeit wächst mit, damit es ungekürzt hineinpasst
                    onChange({ templateId: e.target.value, ...(t ? { location: t.location, minutes: Math.max(entry.minutes, MINUTE_CHOICES.find((m) => m >= minutesOf(t)) ?? entry.minutes) } : {}) })
                  }}
                >
                  <option value="">Die App wählt, was gerade am meisten bringt</option>
                  <optgroup label={`Für ${LOCATION_LABEL[entry.location]}`}>{here.map(option)}</optgroup>
                  {other.length > 0 && <optgroup label={`Für ${LOCATION_LABEL[entry.location === 'gym' ? 'home' : 'gym']}`}>{other.map(option)}</optgroup>}
                </select>
              </label>
            </>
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
          {template && need > entry.minutes && (
            <p className="text-xs text-gelb">
              „{template.name}" braucht etwa {need} Min. In {entry.minutes} Min. kürzt die App es.
            </p>
          )}
          <button type="button" onClick={onDelete} className="taste-gefahr w-full">
            <Trash2 size={16} aria-hidden /> Eintrag entfernen
          </button>
        </div>
      )}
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

/** Füllt sich einmal aus dem gespeicherten Stand; danach gehört die Liste der Bearbeitung. */
function Editor({ initial, templates, exercises, targets, settings }: { initial: Entry[]; templates: WorkoutTemplate[]; exercises: Map<string, Exercise>; targets: VolumeTarget[]; settings: Settings }) {
  const navigate = useNavigate()
  const profile = useProfile()
  const [entries, setEntries] = useState<Entry[]>(initial)
  const [openKey, setOpenKey] = useState<number | null>(null)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)

  const sports = useMemo(() => fixedSports(profile), [profile])
  const sorted = useMemo(() => sortStandard(entries), [entries])
  const chosen = useMemo(() => sorted.flatMap((e) => (e.sport ? [] : templates.filter((t) => t.id === e.templateId))), [sorted, templates])
  const volume = useMemo(() => templateVolume(chosen, exercises, targets), [chosen, exercises, targets])

  const factor = settings.durationFactor ?? 1
  const minutesOf = (t: WorkoutTemplate) => estimateMinutes(t, exercises, factor)
  const free = sorted.filter((e) => !e.sport && !e.templateId).length
  // dieselbe Art zweimal am selben Tag ließe sich später nicht auseinanderhalten
  const clash = sorted.find((e, i) => sorted.some((o, j) => j < i && o.weekday === e.weekday && o.sport === e.sport))

  function patch(key: number, change: Partial<Entry>) {
    setEntries((list) => list.map((e) => (e.key === key ? { ...e, ...change } : e)))
    setDirty(true)
  }

  function add() {
    const key = Math.max(-1, ...entries.map((e) => e.key)) + 1
    const taken = new Set(entries.map((e) => e.weekday))
    const weekday = [1, 2, 3, 4, 5, 6, 7].find((d) => !taken.has(d)) ?? 6
    setEntries([...entries, { key, sport: '', weekday, time: '18:00', location: 'gym', minutes: 40, templateId: '' }])
    setOpenKey(key)
    setDirty(true)
  }

  async function save() {
    setSaving(true)
    await saveStandardPlan(
      db,
      sorted.map((e) => ({ weekday: e.weekday, time: e.time, location: e.location, maxMinutes: e.minutes, ...(e.sport ? { sport: e.sport } : {}), ...(e.templateId ? { templateId: e.templateId } : {}) })),
    )
    navigate('/woche')
  }

  return (
    <div className="space-y-5">
      <div>
        <Link to="/plan" className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-gedimmt">
          <ArrowLeft size={18} aria-hidden /> Plan
        </Link>
        <h1 className="text-2xl font-bold">Standardplan</h1>
        <p className="mt-1 text-sm text-gedimmt">
          Deine normale Woche. Lege fest, an welchem Tag du was machst: ein bestimmtes Workout, ein Training, bei dem die App wählt, oder eine deiner anderen Sportarten.
        </p>
      </div>

      <ul className="space-y-2">
        {sorted.map((e) => (
          <EntryCard
            key={e.key}
            entry={e}
            open={openKey === e.key}
            templates={templates}
            sports={sports}
            minutesOf={minutesOf}
            onToggle={() => setOpenKey(openKey === e.key ? null : e.key)}
            onChange={(change) => patch(e.key, change)}
            onDelete={() => {
              setEntries(entries.filter((x) => x.key !== e.key))
              setDirty(true)
            }}
          />
        ))}
        {sorted.length === 0 && <li className="karte p-4 text-sm text-gedimmt">Noch keine Einträge. Füge deinen ersten Termin hinzu.</li>}
      </ul>

      <button type="button" onClick={add} className="taste w-full">
        <Plus size={18} aria-hidden /> Eintrag hinzufügen
      </button>
      {sports.length === 0 && (
        <p className="text-xs text-gedimmt">
          Pole Dance, Tanzen oder Stretching als feste Termine? Wähle die Sportart zuerst im{' '}
          <Link to="/profil" className="underline">
            Profil
          </Link>
          .
        </p>
      )}

      {chosen.length > 0 && (
        <section className="space-y-3">
          <h2 className="ueberschrift">Was diese Woche an Sätzen bringt</h2>
          <div className="karte p-4">
            <VolumeBars targets={targets} groups={volume.groups} />
            <p className="mt-4 text-xs text-gedimmt">
              Gezählt sind die fest gewählten Workouts.
              {free > 0 ? ` ${free === 1 ? 'Ein Training' : `${free} Trainings`} wählt die App: Sie füllt damit, was dann noch fehlt.` : ''} Andere Sportarten zählen nicht als Sätze, ihre Belastung berücksichtigt die App bei der Erholung.
            </p>
          </div>
        </section>
      )}

      <section className="space-y-2">
        {clash && (
          <p className="text-sm text-gelb">
            {WEEKDAYS[clash.weekday - 1]} hat zwei Einträge derselben Art. Die App erkennt pro Tag nur einen davon als erledigt. Lege einen auf einen anderen Tag.
          </p>
        )}
        <button type="button" onClick={() => void save()} disabled={!dirty || saving || !!clash} className="taste-akzent min-h-14 w-full text-base">
          Standardplan speichern
        </button>
        <p className="text-xs text-gedimmt">
          Gilt ab heute für diese und die nächste Woche und für alle Wochen danach. Vergangene Tage und eingetragene Trainings bleiben. Einzelne Termine, die du in diesen beiden Wochen von Hand geändert hast, werden dabei ersetzt.
        </p>
      </section>
    </div>
  )
}
