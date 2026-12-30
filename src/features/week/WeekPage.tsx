import { useLiveQuery } from 'dexie-react-hooks'
import { inSeedOrder } from '../../sports/flex.ts'
import { flexMinutes } from '../../engine/flex.ts'
import { aiCall, useAiCall, useAiStatus } from '../../ai/client.ts'
import { ExplainAnswer } from '../../ai/contract.ts'
import { explainFacts } from '../../ai/facts.ts'
import TermInfo from '../../ui/Term.tsx'
import { CalendarRange, Check, ChevronDown, ChevronRight, Pin, Plus, RefreshCw, X } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { logActivity } from '../../db/activity.ts'
import { useExerciseMap, useNow, useProfile, useSettings, useTargets, useTemplates } from '../../db/hooks.ts'
import { estimateMinutes } from '../../engine/duration.ts'
import { MODULE_BY_ID, type SportModule } from '../../sports/index.ts'
import { fixedSports } from '../../sports/fixed.ts'
import ActivityForm from '../../ui/ActivityForm.tsx'
import { INTENSITY_LABEL, intensityOf, sportProfile } from '../../engine/sportLoad.ts'
import { deloadActive } from '../../engine/block.ts'
import { db } from '../../db/schema.ts'
import { backfillSession } from '../../db/sessions.ts'
import { addSlot, adjustSlot, cancelSlot, deleteSlot, optimizeWeek, pinSlot, renameSlot, resetWeek, saveWeekAsDefault, uncancelSlot, updateSlot } from '../../db/week.ts'
import { addDays, dayKey, isoWeekday, slotDate, timeOf } from '../../engine/time.ts'
import { sessionMinutes } from '../../engine/sessionStats.ts'
import type { Location, ProfileEntry, Session, SportId } from '../../types.ts'
import { LOCATION_LABEL, SKIP_REASONS, SKIP_REASON_LABEL, WEEKDAY_SHORT, formatSets } from '../../ui/labels.ts'
import VolumeBars from '../../ui/VolumeBars.tsx'
import type { PreviewState } from '../session/PreviewPage.tsx'
import { useWeekPlan, type WeekSlot } from './useWeekPlan.ts'
import { FocusCard, SportStripe } from '../../ui/simple.tsx'
import { sessionSport, slotSport } from '../home/DayStrip.tsx'

const MINUTE_CHOICES = [15, 20, 25, 30, 40, 45, 50, 60, 75, 90]
const dateText = (d: Date) => d.toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' })

/** Vorschau-Daten für das Workout eines Termins. */
function previewOf(row: WeekSlot): PreviewState | undefined {
  const option = row.assignment?.option
  return option ? { template: option.template, reason: option.reason, trimmed: option.trimmed, name: row.slot.customName, slotId: row.slot.id, original: row.slot.custom?.original } : undefined
}

/** Einheiten-Sportarten aus dem Profil: für sie gibt es feste Termine (Kurse). */
function activityModules(profile: ProfileEntry[] | undefined): SportModule[] {
  return fixedSports(profile)
}

interface FormState {
  sport: SportId | ''
  weekday: number
  time: string
  location: Location
  minutes: number
}

function SlotForm({ value, onChange }: { value: FormState; onChange: (v: FormState) => void }) {
  const activities = activityModules(useProfile())
  return (
    <div className="space-y-2">
      {(activities.length > 0 || value.sport) && (
        <select aria-label="Art des Termins" className="feld" value={value.sport} onChange={(e) => onChange({ ...value, sport: e.target.value as SportId | '' })}>
          <option value="">Training (die App wählt das Workout)</option>
          {activities.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      )}
      <div className="grid grid-cols-2 gap-2">
        <select aria-label="Wochentag" className="feld" value={value.weekday} onChange={(e) => onChange({ ...value, weekday: Number(e.target.value) })}>
          {[1, 2, 3, 4, 5, 6, 7].map((d) => (
            <option key={d} value={d}>
              {['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'][d - 1]}
            </option>
          ))}
        </select>
        <input aria-label="Uhrzeit" type="time" className="feld" value={value.time} onChange={(e) => onChange({ ...value, time: e.target.value || value.time })} />
      </div>
      <div className={`grid gap-2 ${value.sport ? '' : 'grid-cols-2'}`}>
        <div className={`rounded-xl bg-hoch p-1 ${value.sport ? 'hidden' : 'flex'}`} role="group" aria-label="Ort">
          {(['gym', 'home'] as const).map((l) => (
            <button
              key={l}
              type="button"
              aria-pressed={value.location === l}
              onClick={() => onChange({ ...value, location: l })}
              className={`min-h-10 flex-1 rounded-lg text-sm font-semibold ${value.location === l ? 'bg-akzent text-grund' : 'text-gedimmt'}`}
            >
              {LOCATION_LABEL[l]}
            </button>
          ))}
        </div>
        <select aria-label="Dauer" className="feld" value={value.minutes} onChange={(e) => onChange({ ...value, minutes: Number(e.target.value) })}>
          {[...new Set([...MINUTE_CHOICES, value.minutes])]
            .sort((a, b) => a - b)
            .map((m) => (
              <option key={m} value={m}>
                {value.sport ? '' : 'max. '}
                {m} Min.
              </option>
            ))}
        </select>
      </div>
    </div>
  )
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-end bg-black/60" role="dialog" aria-modal="true" aria-label={title}>
      <div className="mx-auto flex max-h-[88%] w-full max-w-xl flex-col rounded-t-2xl border-t border-rand bg-grund">
        <div className="flex items-center justify-between px-4 pt-3">
          <div className="font-semibold">{title}</div>
          <button type="button" onClick={onClose} aria-label="Schließen" className="flex h-11 w-11 items-center justify-center text-gedimmt">
            <X size={22} aria-hidden />
          </button>
        </div>
        <div className="space-y-5 overflow-y-auto px-4 pb-6">{children}</div>
      </div>
    </div>
  )
}

function SlotSheet({ row, weekStart, onClose, onPreview }: { row: WeekSlot; weekStart: Date; onClose: () => void; onPreview: () => void }) {
  const { slot, assignment, status } = row
  const [form, setForm] = useState<FormState>({ sport: slot.sport ?? '', weekday: isoWeekday(row.start), time: timeOf(row.start), location: slot.location, minutes: slot.maxMinutes })
  const settings = useSettings()
  const module = slot.sport ? MODULE_BY_ID.get(slot.sport) : undefined
  const [confirmDelete, setConfirmDelete] = useState(false)
  const changed = form.weekday !== isoWeekday(row.start) || form.time !== timeOf(row.start) || form.location !== slot.location || form.minutes !== slot.maxMinutes || form.sport !== (slot.sport ?? '')
  const choices = (assignment?.alternatives ?? []).filter((o) => o.template.source !== 'generated')
  const exercises = useExerciseMap()
  const templates = useTemplates()
  // Flexibility-Workouts für die Auswahl an einem Flexibility-Termin, in der mitgelieferten Reihenfolge
  const flexWorkouts = useLiveQuery(async () => (slot.sport === 'stretching' ? inSeedOrder((await db.templates.toArray()).filter((t) => t.sport === 'stretching')) : []), [slot.sport])
  const now = useNow()
  // Vergangener Termin ohne Training: nachtragen. Der Standardplan steht vorn.
  const canBackfill = !slot.sport && (status === 'missed' || (status === 'open' && row.start < now))
  // eine Einheit lässt sich eintragen, sobald ihr Tag da ist
  const canLog = !!module?.activity && (status === 'missed' || (status === 'open' && dayKey(row.start) <= dayKey(now)))
  // Nachtragen geht mit jedem Workout, egal für welchen Ort der Termin gedacht war: die des Termin-Orts stehen vorn
  const backfillChoices = (templates ?? [])
    .filter((t) => t.source !== 'generated')
    .sort(
      (a, b) =>
        Number(b.location === slot.location) - Number(a.location === slot.location) ||
        Number(b.isStandard) - Number(a.isStandard) ||
        (a.standardPos ?? 0) - (b.standardPos ?? 0) ||
        a.name.localeCompare(b.name, 'de'),
    )

  // frei wählen: alle übrigen Workouts, nicht nur die Vorschläge für diesen Termin
  const [showAll, setShowAll] = useState(false)
  const offered = new Set([...choices.map((o) => o.template.id), slot.assignedTemplateId ?? assignment?.option?.template.id])
  const otherTemplates = backfillChoices.filter((t) => !offered.has(t.id))

  return (
    <Sheet title={`${WEEKDAY_SHORT[isoWeekday(row.start)]} ${dateText(row.start)} · ${timeOf(row.start)}`} onClose={onClose}>
      {status === 'open' && assignment && (
        <section className="space-y-2">
          <h3 className="ueberschrift">Workout</h3>
          {slot.assignedTemplateId && (
            <button type="button" className="taste w-full" onClick={() => void pinSlot(db, slot.id, undefined).then(onClose)}>
              Wieder automatisch planen
            </button>
          )}
          {assignment.option && (
            <>
              <div className="karte border-akzent px-4 py-3">
                <div className="text-xs text-akzent">{assignment.adjusted ? 'Für diesen Termin angepasst' : assignment.pinned ? 'Selbst gewählt' : 'Geplant'}</div>
                <div className="font-semibold">{slot.customName ?? assignment.option.template.name}</div>
                {slot.customName && <div className="text-xs text-gedimmt">Vorlage: {assignment.option.template.name}</div>}
                <div className="text-xs text-gedimmt">{assignment.option.reason}</div>
                {assignment.option.template.tuned && assignment.option.template.tuned.length > 0 && (
                  <div className="mt-1 text-xs text-gedimmt">Für deine Wochenziele ergänzt: {assignment.option.template.tuned.join(', ')}.</div>
                )}
                {/* einfache Ansicht: was die Terminliste weglässt, steht hier */}
                {settings?.simpleView === true && assignment.option.trimmed.length > 0 && (
                  <div className="mt-1 text-xs text-gedimmt">Für die Zeit gekürzt, es entfällt: {assignment.option.trimmed.join(', ')}.</div>
                )}
                {settings?.simpleView === true && assignment.option.gains.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {assignment.option.gains.slice(0, 5).map((g) => (
                      <span key={g.target.id} className="chip">
                        {g.target.label} +{formatSets(assignment.option!.added[g.target.id])}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <button type="button" className="taste w-full" onClick={onPreview}>
                Workout ansehen und anpassen
              </button>
              {slot.custom && (
                <button type="button" className="taste w-full text-gedimmt" onClick={() => void adjustSlot(db, slot.id, slot.custom!.template, slot.custom!.original, undefined)}>
                  Anpassung verwerfen
                </button>
              )}
              <label className="block">
                <span className="text-xs text-gedimmt">Eigener Name für diesen Termin</span>
                <input
                  className="feld mt-1"
                  defaultValue={slot.customName ?? ''}
                  placeholder={assignment.option.template.name}
                  maxLength={40}
                  onBlur={(e) => void renameSlot(db, slot.id, e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                />
              </label>
              <p className="text-xs text-gedimmt">Der Name gilt für diesen Termin und das Training daraus. Die Vorlage selbst benennst du unter Plan um.</p>
            </>
          )}
          {choices.length > 0 && <p className="text-xs text-gedimmt">Stattdessen festlegen:</p>}
          {choices.map((o) => (
            <button
              key={o.template.id}
              type="button"
              className="karte flex w-full items-center gap-3 px-4 py-3 text-left active:opacity-70"
              onClick={() => void pinSlot(db, slot.id, o.template.id).then(onClose)}
            >
              <div className="min-w-0 flex-1">
                <div className="font-medium">
                  {o.template.name}
                  {o.trimmed.length > 0 && <span className="font-normal text-gedimmt"> (gekürzt)</span>}
                </div>
                <div className="text-xs text-gedimmt">
                  ca. {o.minutes} Min.
                  {o.gains.length > 0 && ` · ${o.gains.slice(0, 3).map((g) => `${g.target.label} +${formatSets(o.added[g.target.id])}`).join(', ')}`}
                  {o.blocked.length > 0 && ' · nicht alles erholt'}
                </div>
              </div>
              <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
            </button>
          ))}
          {otherTemplates.length > 0 && (
            <button type="button" className="taste w-full" aria-expanded={showAll} onClick={() => setShowAll((v) => !v)}>
              {showAll ? 'Weniger anzeigen' : `Alle Workouts anzeigen (${otherTemplates.length})`}
            </button>
          )}
          {showAll &&
            otherTemplates.map((t) => (
              <button
                key={t.id}
                type="button"
                className="karte flex w-full items-center gap-3 px-4 py-3 text-left active:opacity-70"
                onClick={() => void pinSlot(db, slot.id, t.id).then(onClose)}
              >
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{t.name}</div>
                  <div className="text-xs text-gedimmt">
                    {t.location === 'gym' ? 'Gym' : 'Home'} · ca. {estimateMinutes(t, exercises ?? new Map(), settings?.durationFactor ?? 1)} Min.
                    {t.location !== slot.location && ' · anderer Ort'}
                  </div>
                </div>
                <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
              </button>
            ))}
        </section>
      )}

      {status === 'open' && slot.sport === 'stretching' && flexWorkouts && exercises && (
        <section className="space-y-2">
          <h3 className="ueberschrift">Workout für diesen Termin</h3>
          {row.flex && (
            <div className="karte space-y-2 border-akzent/60 p-4">
              <div className="flex items-center gap-1.5 font-semibold">
                {row.flexPinned && <Pin size={14} className="shrink-0 text-akzent" aria-hidden />}
                {row.flex.name}
              </div>
              <div className="text-xs text-gedimmt">
                {row.flexPinned ? 'Selbst gewählt' : 'Vorschlag der App'} · ca. {flexMinutes(row.flex, exercises)} Min. · {row.flex.exercises.length} Übungen
              </div>
              {row.flexSwap && <div className="text-xs text-gedimmt">{row.flexSwap}</div>}
              <Link to={`/dehnen/workout/${row.flex.id}`} className="taste w-full">
                Ansehen und anpassen (Länge, Übungen weglassen)
              </Link>
              {row.flexPinned && (
                <button type="button" className="min-h-10 w-full text-sm text-gedimmt underline" onClick={() => void pinSlot(db, slot.id, undefined).then(onClose)}>
                  Wieder die App wählen lassen
                </button>
              )}
            </div>
          )}
          <p className="text-xs text-gedimmt">Stattdessen festlegen:</p>
          {(showAll ? flexWorkouts : flexWorkouts.filter((t) => flexMinutes(t, exercises) <= slot.maxMinutes + 10))
            .filter((t) => t.id !== row.flex?.id)
            .map((t) => (
              <button key={t.id} type="button" className="karte flex w-full items-center gap-3 px-4 py-3 text-left active:opacity-70" onClick={() => void pinSlot(db, slot.id, t.id).then(onClose)}>
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{t.name}</div>
                  <div className="text-xs text-gedimmt">
                    ca. {flexMinutes(t, exercises)} Min. · {t.exercises.length} Übungen{t.source === 'user' ? ' · eigenes Workout' : t.category ? ` · ${t.category}` : ''}
                  </div>
                </div>
                <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
              </button>
            ))}
          {!showAll && flexWorkouts.some((t) => flexMinutes(t, exercises) > slot.maxMinutes + 10) && (
            <button type="button" className="taste w-full" onClick={() => setShowAll(true)}>
              Auch längere Workouts anzeigen
            </button>
          )}
          <Link to="/dehnen/generator" className="taste w-full">
            Workout für heute selbst zusammenstellen
          </Link>
        </section>
      )}

      {status === 'open' && (
        <section className="space-y-2">
          <h3 className="ueberschrift">Termin absagen</h3>
          <div className="flex flex-wrap gap-2">
            {SKIP_REASONS.map(([reason, label]) => (
              <button key={reason} type="button" className="taste" onClick={() => void cancelSlot(db, slot, reason, assignment?.option?.template.id).then(onClose)}>
                {label}
              </button>
            ))}
          </div>
          <p className="text-xs text-gedimmt">Die übrigen Termine der Woche werden danach neu belegt.</p>
        </section>
      )}

      {module && status === 'done' && (
        <p className="text-sm text-gruen">
          {module.name} eingetragen{row.session?.activity ? `: ${row.session.activity.minutes} Min.${module.activity ? `, Intensität ${INTENSITY_LABEL[intensityOf(row.session.activity, sportProfile(module.id, settings)!)]}` : ''}` : ''}.
        </p>
      )}
      {module?.activity && status === 'open' && !canLog && <p className="text-sm text-gedimmt">Am Tag selbst kannst du die Einheit hier als gemacht eintragen.</p>}
      {module && !module.activity && status !== 'done' && (
        <Link to="/dehnen" className="taste-akzent w-full">
          Dehn-Routine wählen
        </Link>
      )}
      {canLog && module?.activity && (
        <section className="space-y-2">
          <h3 className="ueberschrift">{module.name} eintragen</h3>
          <ActivityForm
            module={module}
            minutes={slot.maxMinutes}
            day={dayKey(row.start)}
            submitLabel="Als gemacht eintragen"
            onSubmit={(v) => logActivity(db, module.id, { start: row.start, minutes: v.minutes, intensity: v.intensity, effort: v.effort, strained: v.strained, slotId: slot.id }).then(onClose)}
          />
        </section>
      )}

      {canBackfill && exercises && (
        <section className="space-y-2">
          <h3 className="ueberschrift">Training nachtragen</h3>
          <p className="text-xs text-gedimmt">
            Doch trainiert, aber nicht geloggt? Wähle das Workout. Es zählt dann für Volumen, Erholung und Block, und die restliche Woche
            wird neu geplant. Gewichte und Wiederholungen werden vom letzten Mal übernommen.
          </p>
          <div className="flex flex-wrap gap-2">
            {backfillChoices.map((t) => (
              <button key={t.id} type="button" className="taste" onClick={() => void backfillSession(db, t, exercises, row.start).then(onClose)}>
                {t.name}
                {t.location !== slot.location && <span className="font-normal text-gedimmt">{LOCATION_LABEL[t.location]}</span>}
              </button>
            ))}
          </div>
        </section>
      )}

      {status === 'skipped' && (
        <button type="button" className="taste w-full" onClick={() => void uncancelSlot(db, slot).then(onClose)}>
          Absage zurücknehmen
        </button>
      )}

      {status !== 'done' && (
        <section className="space-y-2">
          <h3 className="ueberschrift">Termin ändern</h3>
          <SlotForm value={form} onChange={setForm} />
          <button
            type="button"
            className="taste-akzent w-full"
            disabled={!changed}
            onClick={() => void updateSlot(db, slot, { start: slotDate(weekStart, form.weekday, form.time), location: form.location, maxMinutes: form.minutes, sport: form.sport || undefined }).then(onClose)}
          >
            Speichern
          </button>
        </section>
      )}

      {confirmDelete ? (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="taste-gefahr" onClick={() => void deleteSlot(db, slot.id).then(onClose)}>
            Löschen
          </button>
          <button type="button" className="taste" onClick={() => setConfirmDelete(false)}>
            Behalten
          </button>
        </div>
      ) : (
        <button type="button" className="taste w-full text-gedimmt" onClick={() => setConfirmDelete(true)}>
          Termin löschen
        </button>
      )}
    </Sheet>
  )
}

const sessionTitle = (s: Session) => s.templateName ?? (s.sport ? MODULE_BY_ID.get(s.sport)?.name : undefined) ?? 'Freies Workout'
// nachgetragene Trainings haben keine gemessene Dauer
const sessionLength = (s: Session) => (s.backfilled ? undefined : (s.activity || s.stretch) && s.activity?.minutes ? s.activity.minutes : sessionMinutes(s))

/** Ein Tag mit mehreren Trainings oder Einheiten: eine Kachel für den Tag, darin jedes mit Uhrzeit und Dauer zum Antippen. */
function DayCard({ sessions, today, onSession }: { sessions: Session[]; today: boolean; onSession: (s: Session) => void }) {
  const start = new Date(sessions[0].startedAt)
  const total = sessions.reduce((sum, s) => sum + (sessionLength(s) ?? 0), 0)
  return (
    <li className="karte opacity-70">
      <div className="flex items-baseline gap-2 px-4 pt-3 text-xs text-gedimmt">
        <span className={`text-sm font-semibold ${today ? 'text-akzent' : 'text-schrift'}`}>
          {WEEKDAY_SHORT[isoWeekday(start)]} {dateText(start)}
        </span>
        <span>
          {sessions.length} Trainings{total > 0 ? ` · ${total} Min.` : ''}
        </span>
      </div>
      <ul className="mt-1 divide-y divide-rand">
        {sessions.map((s) => (
          <li key={s.id}>
            <button type="button" onClick={() => onSession(s)} className="flex min-h-12 w-full items-center gap-2 px-4 py-2 text-left active:opacity-70">
              <Check size={16} className={`shrink-0 ${s.status === 'aborted' ? 'text-gedimmt' : 'text-gruen'}`} aria-hidden />
              <div className="min-w-0 flex-1">
                <div className={`truncate text-sm ${s.status === 'aborted' ? 'text-gedimmt' : 'text-gruen'}`}>{sessionTitle(s)}</div>
                <div className="text-xs text-gedimmt">
                  {timeOf(new Date(s.startedAt))}
                  {sessionLength(s) !== undefined ? ` · ${sessionLength(s)} Min.` : ''}
                  {s.status === 'aborted' ? ' · abgebrochen' : ''}
                </div>
              </div>
              <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </li>
  )
}

/** Ein Training oder eine Einheit ohne eigenen Termin: zusätzlich gemacht, etwa das zweite und dritte am selben Tag. */
function ExtraCard({ session, today, onSession }: { session: Session; today: boolean; onSession: () => void }) {
  const start = new Date(session.startedAt)
  const unit = !!session.activity || !!session.stretch
  const minutes = sessionLength(session)
  return (
    <li className="karte opacity-70">
      <div className="px-4 py-3">
        <div className="flex items-baseline gap-2 text-xs text-gedimmt">
          <span className={`text-sm font-semibold ${today ? 'text-akzent' : 'text-schrift'}`}>
            {WEEKDAY_SHORT[isoWeekday(start)]} {dateText(start)}
          </span>
          <span>
            {timeOf(start)} · {minutes !== undefined ? `${minutes} Min. · ` : ''}ohne Termin{session.status === 'aborted' ? ' · abgebrochen' : ''}
          </span>
        </div>
        <div className={`mt-1 flex items-center gap-1.5 text-sm ${session.status === 'aborted' ? 'text-gedimmt' : 'text-gruen'}`}>
          <Check size={16} aria-hidden /> {sessionTitle(session)}
        </div>
      </div>
      <div className="border-t border-rand p-3">
        <button type="button" className="taste w-full" onClick={onSession}>
          {unit ? 'Einheit ansehen' : 'Training ansehen'}
        </button>
      </div>
    </li>
  )
}

function SlotCard({
  row,
  labels,
  today,
  onOpen,
  onPreview,
  onSession,
  simple,
}: {
  /** einfache Ansicht: nur Name, Zeit und Dauer */
  simple: boolean
  row: WeekSlot
  labels: Map<string, string>
  today: boolean
  onOpen: () => void
  onPreview: () => void
  /** öffnet das erledigte Training dieses Termins */
  onSession: () => void
}) {
  const { slot, status, assignment } = row
  const option = assignment?.option
  const exercises = useExerciseMap()
  const module = slot.sport ? MODULE_BY_ID.get(slot.sport) : undefined
  const head = (
    <div className="flex items-baseline gap-2 text-xs text-gedimmt">
      <span className={`text-sm font-semibold ${today ? 'text-akzent' : 'text-schrift'}`}>
        {WEEKDAY_SHORT[isoWeekday(row.start)]} {dateText(row.start)}
      </span>
      <span>
        {timeOf(row.start)} · {module ? '' : `${LOCATION_LABEL[slot.location]} · `}{slot.maxMinutes} Min.
      </span>
    </div>
  )
  return (
    <li className={`karte ${status === 'open' ? '' : 'opacity-70'} ${today && status === 'open' ? 'border-akzent' : ''}`}>
      <button type="button" onClick={onOpen} className="block w-full px-4 py-3 text-left active:opacity-70" aria-label={`Termin ${WEEKDAY_SHORT[isoWeekday(row.start)]} ${timeOf(row.start)} bearbeiten`}>
        {head}
        {status === 'done' && (
          <div className="mt-1 flex items-center gap-1.5 text-sm text-gruen">
            <Check size={16} aria-hidden /> {row.session?.templateName ?? module?.name ?? 'Freies Workout'}
          </div>
        )}
        {status === 'skipped' && <div className="mt-1 text-sm text-gedimmt">Abgesagt{row.skip ? ` (${SKIP_REASON_LABEL[row.skip.reason]})` : ''}</div>}
        {status === 'missed' && <div className="mt-1 text-sm text-gedimmt">Nicht trainiert</div>}
        {status === 'open' && row.flex && (
          <>
            <div className="mt-1 flex items-center gap-1.5 font-semibold">
              {row.flexPinned && <Pin size={14} className="shrink-0 text-akzent" aria-label="Selbst gewählt" />}
              {row.flex.name}
            </div>
            <div className="mt-0.5 text-xs text-gedimmt">
              {module?.name} · {row.flexPinned ? 'selbst gewählt' : 'Vorschlag der App'}, ca. {exercises ? flexMinutes(row.flex, exercises) : row.slot.maxMinutes} Min. · die aktiv arbeitenden Muskeln zählen ins Wochenvolumen
            </div>
          </>
        )}
        {status === 'open' && option && (
          <>
            <div className="mt-1 flex items-center gap-1.5 font-semibold">
              {assignment.pinned && <Pin size={14} className="shrink-0 text-akzent" aria-label="Selbst gewählt" />}
              {slot.customName ?? option.template.name}
              {!simple && option.trimmed.length > 0 && <span className="font-normal text-gedimmt">(gekürzt)</span>}
              {assignment.adjusted && <span className="font-normal text-akzent">(angepasst)</span>}
              {!simple && !assignment.adjusted && option.template.tuned && option.template.tuned.length > 0 && <span className="font-normal text-gedimmt">(Sätze ergänzt)</span>}
            </div>
            <div className="mt-0.5 text-xs text-gedimmt">
              {slot.customName ? `${option.template.name} · ` : ''}
              ca. {option.minutes} Min. · {option.template.exercises.length} Übungen
            </div>
            <div className={simple ? 'hidden' : 'mt-2 flex flex-wrap gap-1.5'}>
              {Object.entries(option.added)
                .filter(([, sets]) => sets > 0)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 5)
                .map(([id, sets]) => (
                  <span key={id} className="chip">
                    {labels.get(id) ?? id} +{formatSets(sets)}
                  </span>
                ))}
            </div>
          </>
        )}
        {status === 'open' && module && !row.flex && <div className="mt-1 font-semibold">{module.name}</div>}
        {status === 'open' && !module && !option && <div className="mt-1 text-sm text-gedimmt">{assignment?.note ?? 'Frei'}</div>}
      </button>
      {status === 'done' && row.session && (
        <div className="border-t border-rand p-3">
          <button type="button" className="taste w-full" onClick={onSession}>
            {row.session.activity || row.session.stretch ? 'Einheit ansehen' : 'Training ansehen'}
          </button>
        </div>
      )}
      {status === 'open' && row.flex && (
        <div className="grid grid-cols-2 gap-2 border-t border-rand p-3">
          <Link to={`/dehnen/workout/${row.flex.id}`} className={today ? 'taste-akzent' : 'taste'}>
            {today ? 'Ansehen und starten' : 'Ansehen'}
          </Link>
          <button type="button" className="taste" onClick={onOpen}>
            Anderes Workout
          </button>
        </div>
      )}
      {status === 'open' && option && (
        <div className="border-t border-rand p-3">
          <button type="button" className={`${today ? 'taste-akzent' : 'taste'} w-full`} onClick={onPreview}>
            {today ? 'Ansehen und starten' : 'Workout ansehen'}
          </button>
        </div>
      )}
    </li>
  )
}

const WEEKDAY_LONG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag']

/**
 * Einfache Ansicht: die Woche als sieben Tage, je Tag eine Kachel mit allen Terminen und zusätzlich Gemachtem als Zeilen.
 * Jede Zeile trägt den Farbstreifen ihrer Sportart; Tippen auf die Zeile öffnet den Termin wie bisher die Kachel.
 */
function SimpleWeek({
  weekStart,
  rows,
  extras,
  today,
  onOpen,
  onPreview,
  onSession,
  onAdd,
}: {
  weekStart: Date
  rows: WeekSlot[]
  extras: Session[]
  today: string
  onOpen: (r: WeekSlot) => void
  onPreview: (r: WeekSlot) => void
  onSession: (s: Session) => void
  onAdd: (weekday: number) => void
}) {
  const exercises = useExerciseMap()
  return (
    <ul className="space-y-2">
      {WEEKDAY_LONG.map((dayName, i) => {
        const date = addDays(weekStart, i)
        const key = dayKey(date)
        const items = [
          ...rows.filter((r) => dayKey(r.start) === key).map((r) => ({ at: (r.status === 'done' && r.session ? new Date(r.session.startedAt) : r.start).getTime(), row: r, extra: undefined as Session | undefined })),
          ...extras.filter((x) => dayKey(new Date(x.startedAt)) === key).map((x) => ({ at: new Date(x.startedAt).getTime(), row: undefined as WeekSlot | undefined, extra: x })),
        ].sort((a, b) => a.at - b.at)
        const isToday = key === today
        return (
          <li key={key} className={`karte ${isToday ? 'border-akzent' : ''}`}>
            <div className="flex items-center justify-between gap-2 pl-4 pr-1">
              <div className="py-2 text-base font-semibold">
                {dayName} <span className="font-normal text-gedimmt">{dateText(date)}</span>
                {isToday && <span className="ml-2 text-sm font-semibold text-akzent">Heute</span>}
              </div>
              <button type="button" aria-label={`Termin am ${dayName} hinzufügen`} onClick={() => onAdd(i + 1)} className="flex h-11 w-11 shrink-0 items-center justify-center text-gedimmt active:opacity-70">
                <Plus size={20} aria-hidden />
              </button>
            </div>
            {items.length === 0 && <p className="px-4 pb-3 text-sm text-gedimmt">Kein Termin</p>}
            {items.length > 0 && (
              <ul className="divide-y divide-white/10 border-t border-white/10">
                {items.map(({ row: r, extra }) => {
                  if (extra) {
                    const minutes = sessionLength(extra)
                    return (
                      <li key={extra.id}>
                        <button type="button" onClick={() => onSession(extra)} className="flex min-h-14 w-full items-stretch gap-3 px-4 py-3 text-left active:opacity-70" aria-label={`${sessionTitle(extra)} ansehen`}>
                          <SportStripe sport={sessionSport(extra)} />
                          <span className="min-w-0 flex-1">
                            <span className="block break-words font-semibold">{sessionTitle(extra)}</span>
                            <span className="mt-0.5 block text-xs text-gedimmt">
                              {timeOf(new Date(extra.startedAt))} · {minutes !== undefined ? `${minutes} Min. · ` : ''}ohne Termin
                            </span>
                            <span className={`mt-1 flex items-center gap-1 text-xs font-semibold ${extra.status === 'aborted' ? 'text-gedimmt' : 'text-gruen'}`}>
                              {extra.status === 'aborted' ? 'Abgebrochen' : <><Check size={14} aria-hidden /> Erledigt</>}
                            </span>
                          </span>
                          <ChevronRight size={18} className="shrink-0 self-center text-gedimmt" aria-hidden />
                        </button>
                      </li>
                    )
                  }
                  if (!r) return null
                  const { slot, status, assignment } = r
                  const option = assignment?.option
                  const module = slot.sport ? MODULE_BY_ID.get(slot.sport) : undefined
                  const open = status === 'open'
                  const name =
                    status === 'done'
                      ? (r.session?.templateName ?? module?.name ?? 'Freies Workout')
                      : r.flex
                        ? r.flex.name
                        : option
                          ? (slot.customName ?? option.template.name)
                          : (module?.name ?? (open ? (assignment?.note ?? 'Frei') : 'Training'))
                  const pinned = open && (r.flex ? r.flexPinned : assignment?.pinned)
                  return (
                    <li key={slot.id} className={open || status === 'done' ? '' : 'opacity-70'}>
                      <div className="flex items-stretch gap-3 px-4 py-3">
                        <SportStripe sport={slotSport(r)} />
                        <div className="min-w-0 flex-1">
                          <button type="button" onClick={() => onOpen(r)} className="block min-h-11 w-full text-left active:opacity-70" aria-label={`Termin ${dayName} ${timeOf(r.start)} bearbeiten`}>
                            <span className="flex items-start gap-1.5 font-semibold">
                              {pinned && <Pin size={14} className="mt-1 shrink-0 text-akzent" aria-label="Selbst gewählt" />}
                              <span className="min-w-0 break-words">
                                {name}
                                {open && option && assignment?.adjusted && <span className="font-normal text-akzent"> (angepasst)</span>}
                              </span>
                            </span>
                            <span className="mt-0.5 block text-xs text-gedimmt">
                              {timeOf(r.start)} · {module ? '' : `${LOCATION_LABEL[slot.location]} · `}
                              {slot.maxMinutes} Min.
                              {open && option ? ` · ca. ${option.minutes} Min., ${option.template.exercises.length} Übungen` : ''}
                              {open && option && slot.customName ? ` · ${option.template.name}` : ''}
                            </span>
                            {open && r.flex && (
                              <span className="mt-0.5 block text-xs text-gedimmt">
                                {module?.name} · {r.flexPinned ? 'selbst gewählt' : 'Vorschlag der App'}, ca. {exercises ? flexMinutes(r.flex, exercises) : slot.maxMinutes} Min. · die aktiv arbeitenden Muskeln zählen ins Wochenvolumen
                              </span>
                            )}
                            {status === 'done' && (
                              <span className="mt-1 flex items-center gap-1 text-xs font-semibold text-gruen">
                                <Check size={14} aria-hidden /> Erledigt
                              </span>
                            )}
                            {status === 'skipped' && <span className="mt-1 block text-xs text-gedimmt">Abgesagt{r.skip ? ` (${SKIP_REASON_LABEL[r.skip.reason]})` : ''}</span>}
                            {status === 'missed' && <span className="mt-1 block text-xs text-gedimmt">Nicht trainiert</span>}
                          </button>
                          {status === 'done' && r.session && (
                            <button type="button" className="taste mt-2 min-h-11 w-full" onClick={() => onSession(r.session!)}>
                              {r.session.activity || r.session.stretch ? 'Einheit ansehen' : 'Training ansehen'}
                            </button>
                          )}
                          {open && r.flex && (
                            <div className="mt-2 grid grid-cols-2 gap-2">
                              <Link to={`/dehnen/workout/${r.flex.id}`} className={`${isToday ? 'taste-akzent' : 'taste'} min-h-11`}>
                                {isToday ? 'Ansehen und starten' : 'Ansehen'}
                              </Link>
                              <button type="button" className="taste min-h-11" onClick={() => onOpen(r)}>
                                Anderes Workout
                              </button>
                            </div>
                          )}
                          {open && option && (
                            <button type="button" className={`${isToday ? 'taste-akzent' : 'taste'} mt-2 min-h-11 w-full`} onClick={() => onPreview(r)}>
                              {isToday ? 'Ansehen und starten' : 'Workout ansehen'}
                            </button>
                          )}
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </li>
        )
      })}
    </ul>
  )
}

export default function WeekPage() {
  const now = useNow()
  const navigate = useNavigate()
  const data = useWeekPlan(now)
  const targets = useTargets()
  const exercises = useExerciseMap()
  const [which, setWhich] = useState<'this' | 'next'>('this')
  const settings = useSettings()
  const [openId, setOpenId] = useState<string | null>(null)
  const [adding, setAdding] = useState<FormState | null>(null)
  const [saved, setSaved] = useState(false)
  const [confirmOptimize, setConfirmOptimize] = useState(false)
  const ai = useAiStatus()
  const explain = useAiCall<{ week: string; text: string }>()

  if (!data || !targets || !exercises) return null

  const weekStart = which === 'this' ? data.thisWeek : data.nextWeek
  const key = dayKey(weekStart)
  const rows = data.slots.filter((r) => r.slot.weekStart === key)
  // Termine und zusätzlich Gemachtes in einer Liste nach Zeit: sonst fehlte, was ohne Termin trainiert wurde
  const extras = which === 'this' ? data.extras : []
  // Mehrere Trainings an einem Tag stehen zusammen in einer Kachel für den Tag, auch die mit eigenem Termin
  const doneByDay = new Map<string, Session[]>()
  for (const s of [...rows.flatMap((r) => (r.status === 'done' && r.session ? [r.session] : [])), ...extras]) {
    const day = dayKey(new Date(s.startedAt))
    doneByDay.set(day, [...(doneByDay.get(day) ?? []), s])
  }
  const grouped = new Set<string>()
  const entries: { at: number; row?: WeekSlot; extra?: Session; day?: Session[] }[] = []
  for (const [, list] of doneByDay) {
    if (list.length < 2) continue
    list.sort((a, b) => a.startedAt.localeCompare(b.startedAt))
    for (const s of list) grouped.add(s.id)
    entries.push({ at: new Date(list[0].startedAt).getTime(), day: list })
  }
  for (const row of rows) if (!row.session || !grouped.has(row.session.id)) entries.push({ at: row.start.getTime(), row })
  for (const extra of extras) if (!grouped.has(extra.id)) entries.push({ at: new Date(extra.startedAt).getTime(), extra })
  entries.sort((a, b) => a.at - b.at)
  const summary = data.plan.weeks.find((w) => w.weekStart === key)
  // die Deload-Woche betrifft die Woche, in der sie noch läuft
  const deloadWeek = deloadActive(settings, now) && weekStart.toISOString() < settings!.deloadUntil!
  const openRow = rows.find((r) => r.slot.id === openId)
  const today = dayKey(now)
  const labelById = new Map(targets.map((t) => [t.id, t.label]))
  // „Workouts neu vorschlagen": offene Trainingstermine der Woche rein nach den Zielen planen
  const openTraining = rows.filter((r) => r.status === 'open' && !r.slot.sport)
  const ownChoices = openTraining.filter((r) => r.slot.assignedTemplateId || r.slot.custom).length
  const optimized = (settings?.goalWeeks ?? []).includes(key)
  const simple = settings?.simpleView === true
  const optimize = () => {
    setConfirmOptimize(false)
    void optimizeWeek(db, key, true, openTraining.map((r) => r.slot.id))
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Woche</h1>
          <Link to="/kalender" className="taste min-h-11">
            <CalendarRange size={18} aria-hidden /> Kalender
          </Link>
        </div>
        <div className="mt-3 flex rounded-xl bg-hoch p-1" role="group" aria-label="Woche wählen">
          {(
            [
              ['this', 'Diese Woche', data.thisWeek],
              ['next', 'Nächste Woche', data.nextWeek],
            ] as const
          ).map(([id, label, start]) => (
            <button
              key={id}
              type="button"
              aria-pressed={which === id}
              onClick={() => setWhich(id)}
              className={`min-h-11 flex-1 rounded-lg text-sm font-semibold ${which === id ? 'bg-akzent text-grund' : 'text-gedimmt'}`}
            >
              {label}
              <span className="block text-[11px] font-normal">
                {dateText(start)} – {dateText(addDays(start, 6))}
              </span>
            </button>
          ))}
        </div>
      </div>

      {simple && rows.length + extras.length > 0 && (() => {
        const planned = rows.filter((r) => r.status !== 'skipped').length
        const done = rows.filter((r) => r.status === 'done').length
        const extraDone = extras.filter((x) => x.status !== 'aborted').length
        return (
          <FocusCard label={which === 'this' ? 'Diese Woche' : 'Nächste Woche'} title={<span className="tabular-nums">{done} von {planned} Einheiten</span>} className="!p-4">
            <div className="balken-spur mt-3 h-1.5 overflow-hidden rounded-full">
              <div className="balken-voll h-full rounded-full" style={{ width: `${planned > 0 ? Math.min(100, (done / planned) * 100) : 0}%` }} />
            </div>
            {extraDone > 0 && <p className="mt-2 text-sm">Dazu {extraDone === 1 ? '1 Einheit' : `${extraDone} Einheiten`} ohne Termin.</p>}
          </FocusCard>
        )
      })()}

      {deloadWeek && (
        <p className="karte border-akzent p-4 text-sm">
          Deload-Woche bis {new Date(settings!.deloadUntil!).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}:{' '}
          {settings!.deloadMode === 'halfWeight' ? 'halbes Gewicht' : 'jede Übung nur ein Satz'}. Die Volumenziele gelten so lange nicht.
        </p>
      )}

      {!deloadWeek && summary && summary.warnings.length > 0 && simple && (
        <details className="karte border-gelb/40 bg-gelb/10 text-sm">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 [&::-webkit-details-marker]:hidden">
            {summary.warnings.length === 1 ? '1 Hinweis zur Woche' : `${summary.warnings.length} Hinweise zur Woche`}
            <ChevronDown size={16} className="shrink-0 text-gedimmt" aria-hidden />
          </summary>
          <ul className="space-y-2 px-4 pb-4">
            {summary.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </details>
      )}
      {!deloadWeek && summary && summary.warnings.length > 0 && !simple && (
        <ul className="karte space-y-2 border-gelb/40 bg-gelb/10 p-4 text-sm">
          {summary.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}

      {ai.configured && !deloadWeek && rows.length > 0 && (
        <div className="karte space-y-3 p-4">
          {explain.data?.week === key && <p className="text-sm">{explain.data.text}</p>}
          {explain.error && <p className="text-sm text-rot">{explain.error}</p>}
          <button
            type="button"
            className="taste w-full"
            disabled={!ai.online || explain.busy}
            onClick={() =>
              void explain.run(async () => ({
                week: key,
                text: (await aiCall('/api/erklaerung', ExplainAnswer, { facts: explainFacts(rows, summary?.warnings ?? [], which === 'this' ? 'diese Woche' : 'nächste Woche') })).text,
              }))
            }
          >
            {explain.busy ? 'Claude erklärt …' : 'Warum so geplant?'}
          </button>
          {!ai.online && <p className="text-xs text-gedimmt">Kein Netz: Die KI pausiert.</p>}
        </div>
      )}

      <section className="space-y-2">
        <h2 className="ueberschrift">Termine</h2>
        {entries.length === 0 && !simple && <p className="karte p-4 text-sm text-gedimmt">Keine Termine in dieser Woche.</p>}
        {simple && (
          <SimpleWeek
            weekStart={weekStart}
            rows={rows}
            extras={extras}
            today={today}
            onOpen={(r) => setOpenId(r.slot.id)}
            onPreview={(r) => navigate('/start', { state: previewOf(r) })}
            onSession={(x) => navigate(`/training/${x.id}`, { state: { back: '/woche' } })}
            onAdd={(weekday) => setAdding({ sport: '', weekday, time: '10:00', location: 'gym', minutes: 40 })}
          />
        )}
        <ul className={simple ? 'hidden' : 'space-y-2'}>
          {entries.map(({ row: r, extra, day }) =>
            day ? (
              <DayCard key={`tag-${day[0].id}`} sessions={day} today={dayKey(new Date(day[0].startedAt)) === today} onSession={(s) => navigate(`/training/${s.id}`, { state: { back: '/woche' } })} />
            ) : extra ? (
              <ExtraCard key={extra.id} session={extra} today={dayKey(new Date(extra.startedAt)) === today} onSession={() => navigate(`/training/${extra.id}`, { state: { back: '/woche' } })} />
            ) : r ? (
            <SlotCard
              key={r.slot.id}
              row={r}
              labels={labelById}
              today={dayKey(r.start) === today}
              simple={simple}
              onOpen={() => setOpenId(r.slot.id)}
              onPreview={() => navigate('/start', { state: previewOf(r) })}
              onSession={() => r.session && navigate(`/training/${r.session.id}`, { state: { back: '/woche' } })}
            />
            ) : null,
          )}
        </ul>
        {openTraining.length > 0 &&
          (optimized ? (
            <div className="karte space-y-2 p-4">
              <p className="text-sm">
                {summary?.optimized === false
                  ? 'Neu vorgeschlagen: Der bisherige Plan trifft deine Ziele mit diesen Terminen schon am gleichmäßigsten, deshalb bleibt er. Mehr geht nur mit einem weiteren Termin oder mehr Zeit.'
                  : 'Neu vorgeschlagen: Die offenen Termine haben jetzt die Workouts, die deine Ziele am gleichmäßigsten treffen, auch frisch zusammengestellte.'}
              </p>
              <button type="button" className="taste w-full text-gedimmt" onClick={() => void optimizeWeek(db, key, false)}>
                Wieder wie gewohnt planen
              </button>
            </div>
          ) : confirmOptimize ? (
            <div className="karte space-y-3 p-4">
              <p className="text-sm">
                {ownChoices === 1 ? 'Ein Termin hat' : `${ownChoices} Termine haben`} ein selbst gewähltes oder angepasstes Workout. Beim neuen Vorschlag
                {ownChoices === 1 ? ' geht das' : ' gehen diese'} verloren.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className="taste-akzent" onClick={optimize}>
                  Neu vorschlagen
                </button>
                <button type="button" className="taste" onClick={() => setConfirmOptimize(false)}>
                  Abbrechen
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="taste w-full" onClick={() => (ownChoices > 0 ? setConfirmOptimize(true) : optimize())}>
              <RefreshCw size={16} aria-hidden /> Workouts neu vorschlagen
            </button>
          ))}
        <button type="button" className={simple && !rows.some((r) => r.status === 'open' && dayKey(r.start) === today) ? 'taste-akzent w-full' : 'taste w-full'} onClick={() => setAdding({ sport: '', weekday: 6, time: '10:00', location: 'gym', minutes: 40 })}>
          <Plus size={18} aria-hidden /> {simple ? 'Training planen' : 'Termin hinzufügen'}
        </button>
      </section>

      {summary && (
        simple ? (
          <details className="karte">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 text-sm font-semibold [&::-webkit-details-marker]:hidden">
              Volumen am Ende der Woche
              <ChevronDown size={16} className="shrink-0 text-gedimmt" aria-hidden />
            </summary>
            <div className="px-4 pb-4">
              <VolumeBars targets={targets} groups={summary.volume.groups} direct={summary.volume.direct} />
              <p className="mt-4 flex items-center text-xs text-gedimmt">
                <span>Geloggte Sätze dieser Woche plus das, was die offenen Termine bringen.</span>
                <TermInfo term="volumen" />
              </p>
            </div>
          </details>
        ) : (
          <section className="space-y-3">
            <h2 className="ueberschrift">Volumen am Ende der Woche</h2>
            <div className="karte p-4">
              <VolumeBars targets={targets} groups={summary.volume.groups} direct={summary.volume.direct} />
              <p className="mt-4 text-xs text-gedimmt">Geloggte Sätze dieser Woche plus das, was die offenen Termine bringen.</p>
            </div>
          </section>
        )
      )}

      <section className="space-y-2">
        <h2 className="ueberschrift">Standardwoche</h2>
        <Link to="/standardplan" className={simple ? 'taste w-full' : 'taste-rahmen w-full'}>
          Standardplan bearbeiten
        </Link>
        <button
          type="button"
          className={simple ? 'hidden' : 'taste w-full'}
          onClick={() =>
            void saveWeekAsDefault(db, weekStart).then(() => {
              setSaved(true)
              setTimeout(() => setSaved(false), 2500)
            })
          }
        >
          {saved ? 'Gespeichert' : 'Diese Termine als Standardwoche speichern'}
        </button>
        <button type="button" className={simple ? 'hidden' : 'taste w-full text-gedimmt'} onClick={() => void resetWeek(db, weekStart)}>
          Auf Standardwoche zurücksetzen
        </button>
        <p className={simple ? 'hidden' : 'text-xs text-gedimmt'}>Neue Wochen starten mit der Standardwoche. Vergangene Tage bleiben beim Zurücksetzen unverändert.</p>
        {simple && (
          <details className="karte">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 text-sm font-semibold [&::-webkit-details-marker]:hidden">
              Weitere Aktionen
              <ChevronDown size={16} className="shrink-0 text-gedimmt" aria-hidden />
            </summary>
            <div className="space-y-2 px-4 pb-4">
              <button
                type="button"
                className="taste w-full"
                onClick={() =>
                  void saveWeekAsDefault(db, weekStart).then(() => {
                    setSaved(true)
                    setTimeout(() => setSaved(false), 2500)
                  })
                }
              >
                {saved ? 'Gespeichert' : 'Diese Termine als Standardwoche speichern'}
              </button>
              <button type="button" className="taste w-full text-gedimmt" onClick={() => void resetWeek(db, weekStart)}>
                Auf Standardwoche zurücksetzen
              </button>
              <p className="text-xs text-gedimmt">Neue Wochen starten mit der Standardwoche. Vergangene Tage bleiben beim Zurücksetzen unverändert.</p>
            </div>
          </details>
        )}
      </section>

      {openRow && <SlotSheet key={openRow.slot.id} row={openRow} weekStart={weekStart} onClose={() => setOpenId(null)} onPreview={() => navigate('/start', { state: previewOf(openRow) })} />}

      {adding && (
        <Sheet title="Termin hinzufügen" onClose={() => setAdding(null)}>
          <SlotForm value={adding} onChange={setAdding} />
          <button
            type="button"
            className="taste-akzent w-full"
            onClick={() =>
              void addSlot(db, weekStart, { start: slotDate(weekStart, adding.weekday, adding.time), location: adding.sport ? 'home' : adding.location, maxMinutes: adding.minutes, sport: adding.sport || undefined }).then(() => setAdding(null))
            }
          >
            Hinzufügen
          </button>
        </Sheet>
      )}
    </div>
  )
}
