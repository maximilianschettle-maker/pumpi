import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight, Lightbulb } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { logActivity } from '../../db/activity.ts'
import { DEFAULT_SESSIONS_PER_WEEK, activityCount } from '../../engine/activity.ts'
import { useExerciseMap, useHistory, useNow, useProfile, useSettings, useTargets, useTemplates } from '../../db/hooks.ts'
import { MODULE_BY_ID, type SportModule } from '../../sports/index.ts'
import { heldSeconds, minutesText, stretchSummary } from '../../engine/stretch.ts'
import { DEFAULT_STRETCH_MINUTES, STRETCH_POSITION_BY_ID } from '../../sports/stretching.ts'
import { activeSkills, currentStage, stageReady } from '../../sports/skills.ts'
import EffortPicker from '../../ui/EffortPicker.tsx'
import Stepper from '../../ui/Stepper.tsx'
import { db } from '../../db/schema.ts'
import { setDeload, skipToday, startFreeSession, unskipToday } from '../../db/sessions.ts'
import { acceptTip, dismissTip, ensureTip } from '../../db/tips.ts'
import { countsForBlock, deloadActive } from '../../engine/block.ts'
import { backupDue, sessionMinutes } from '../../engine/sessionStats.ts'
import { blockProgress, suggest, type Option } from '../../engine/suggest.ts'
import { addDays, dayKey } from '../../engine/time.ts'
import type { Location } from '../../types.ts'
import { LOCATION_LABEL, SKIP_REASONS, SKIP_REASON_LABEL as REASON_LABEL, formatSets, setsLabel } from '../../ui/labels.ts'
import MuscleMap from '../../ui/MuscleMap.tsx'
import VolumeBars from '../../ui/VolumeBars.tsx'
import type { PreviewState } from '../session/PreviewPage.tsx'
import { useWeekPlan } from '../week/useWeekPlan.ts'

const MINUTE_CHOICES = [15, 20, 30, 40, 60]


const CHOICE_KEY = 'pumpi.start'

interface Choice {
  location: Location
  minutes: number
}

/** Eine heute getroffene Wahl von Ort und Zeit gilt für den Rest des Tages. */
function storedChoice(today: string): Choice | undefined {
  try {
    const raw = JSON.parse(localStorage.getItem(CHOICE_KEY) ?? 'null')
    if (raw?.day === today && (raw.location === 'gym' || raw.location === 'home') && typeof raw.minutes === 'number') return raw
  } catch {
    // unlesbar: ignorieren
  }
  return undefined
}

/** Ein Vorschlag. Antippen öffnet die Vorschau, gestartet wird erst dort. */
function OptionCard({ option, name, primary, onOpen }: { option: Option; name?: string; primary: boolean; onOpen: () => void }) {
  const { template } = option
  return (
    <button type="button" onClick={onOpen} aria-label={`${name ?? template.name} ansehen`} className={`karte flex w-full items-center gap-3 p-4 text-left active:opacity-70 ${primary ? 'border-akzent' : ''}`}>
      <div className="min-w-0 flex-1">
        {primary && <div className="text-xs font-semibold uppercase tracking-wider text-akzent">Empfehlung</div>}
        <div className={`font-semibold ${primary ? 'text-lg' : ''}`}>
          {name ?? template.name}
          {option.trimmed.length > 0 && <span className="font-normal text-gedimmt"> (gekürzt)</span>}
        </div>
        <div className="mt-0.5 text-xs text-gedimmt">
          {name && name !== template.name ? `${template.name} · ` : ''}
          {LOCATION_LABEL[template.location]} · ca. {option.minutes} Min. · {template.exercises.length} Übungen
        </div>
        <p className="mt-2 text-sm">{option.reason}</p>
        {option.gains.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {option.gains.slice(0, 4).map((g) => (
              <span key={g.target.id} className="chip">
                {g.target.label} +{formatSets(option.added[g.target.id])}
              </span>
            ))}
          </div>
        )}
      </div>
      <ChevronRight size={20} className="shrink-0 text-gedimmt" aria-hidden />
    </button>
  )
}

export default function StartPage() {
  const navigate = useNavigate()
  const now = useNow()
  const exercises = useExerciseMap()
  const templates = useTemplates()
  const targets = useTargets()
  const settings = useSettings()
  const history = useHistory(now)
  const week = useWeekPlan(now)
  const setCounts = useLiveQuery(async () => {
    const counts = new Map<string, number>()
    await db.setLogs.each((l) => counts.set(l.sessionId, (counts.get(l.sessionId) ?? 0) + 1))
    return counts
  }, [])

  const tip = useLiveQuery(() => db.tips.filter((t) => t.status === 'open').first(), [])
  const sessionCount = history?.sessions.length

  const today = dayKey(now)
  // höchstens ein neuer Tipp pro Woche; geprüft beim Öffnen und nach jedem Training
  useEffect(() => {
    if (sessionCount !== undefined) void ensureTip(db)
  }, [today, sessionCount])
  const [override, setOverride] = useState<Choice | undefined>(() => storedChoice(today))
  const [skipOpen, setSkipOpen] = useState(false)
  const profile = useProfile()
  const activities = (profile ?? []).map((p) => MODULE_BY_ID.get(p.sport)).filter((m): m is SportModule => !!m?.activity)
  // Einheit, die gerade eingetragen wird
  const [unit, setUnit] = useState<{ module: SportModule; minutes: number; effort: number; day: string } | null>(null)
  const [volumeView, setVolumeView] = useState<'body' | 'bars'>(() => (localStorage.getItem('pumpi.volumen') === 'bars' ? 'bars' : 'body'))
  const [forceTrain, setForceTrain] = useState(false)

  // Der heutige Termin aus dem Wochenplan gibt Ort und Zeit vor, sonst Gym mit 40 Minuten
  const todaysSlot = useMemo(() => week?.slots.find((s) => dayKey(s.start) === today && s.status !== 'missed'), [week, today])
  const choice: Choice = useMemo(() => {
    if (override) return override
    return todaysSlot ? { location: todaysSlot.slot.location, minutes: todaysSlot.slot.maxMinutes } : { location: 'gym', minutes: 40 }
  }, [override, todaysSlot])

  const suggestion = useMemo(() => {
    if (!exercises || !templates || !targets || !settings || !history) return undefined
    return suggest({
      now,
      location: choice.location,
      maxMinutes: choice.minutes,
      exercises,
      templates,
      targets,
      settings,
      logs: history.logs,
      // Einheiten wie Pole oder Tanzen sind kein Workout: sie sperren den Tag nicht
      sessions: history.sessions.filter((s) => !s.activity),
      skips: history.skips,
    })
  }, [now, choice, exercises, templates, targets, settings, history])

  if (!exercises || !templates || !targets || !settings || !history || !suggestion || !setCounts || !week) return null

  // Passt die Wahl zum heutigen Termin, steht dessen Workout aus dem Wochenplan vorn: Start und Woche sagen dasselbe.
  const planned =
    todaysSlot?.status === 'open' && todaysSlot.slot.location === choice.location && todaysSlot.slot.maxMinutes === choice.minutes
      ? todaysSlot.assignment?.option
      : undefined
  const options = planned ? [planned, ...suggestion.options.filter((o) => o.template.id !== planned.template.id)].slice(0, 3) : suggestion.options

  const running = history.running
  const skills = activeSkills(profile ?? [])
  const skillReady = skills.find((s) => stageReady(s, currentStage(s, settings.skillStages, templates), history.logs))
  const stretchEntry = profile?.find((p) => p.sport === 'stretching')
  const stretchGoal = stretchEntry ? (stretchEntry.minutesPerWeek ?? DEFAULT_STRETCH_MINUTES) : undefined
  const stretchMinutes = Math.round(stretchSummary(history.sessions, STRETCH_POSITION_BY_ID, addDays(now, -7), now).seconds / 60)
  const past = [...history.sessions].sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1)).slice(0, 10)
  const block = blockProgress(history.sessions.filter(countsForBlock).length, settings.blockLengthSessions)
  const deload = deloadActive(settings, now)
  const todaysSkip = history.skips.find((s) => dayKey(new Date(s.date)) === today)
  const showOptions = !running && (suggestion.status === 'train' || forceTrain)

  function choose(patch: Partial<Choice>) {
    const next = { ...choice, ...patch }
    setOverride(next)
    localStorage.setItem(CHOICE_KEY, JSON.stringify({ day: today, ...next }))
  }

  // Der eigene Name aus dem Wochenplan gehört zum heutigen Termin und seinem Workout
  const plannedName = planned ? todaysSlot?.slot.customName : undefined

  function open(option: Option) {
    const state: PreviewState = { template: option.template, reason: option.reason, trimmed: option.trimmed, name: option === planned ? plannedName : undefined }
    navigate('/start', { state })
  }

  async function startFree() {
    const session = await startFreeSession(db, choice.location)
    navigate(`/training/${session.id}`)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-baseline justify-between">
        <h1 className="bg-anlauf bg-clip-text text-2xl font-bold text-transparent">Pumpi</h1>
        <span className="text-xs text-gedimmt">
          Block {block.blockNo} · {block.done}/{block.length}
        </span>
      </div>

      {backupDue(history.sessions, settings.lastBackupAt) && (
        <Link to="/daten" className="karte flex items-center gap-3 border-gelb/40 bg-gelb/10 p-4 text-sm">
          <span className="flex-1">Seit dem letzten Backup sind 10 Trainings dazugekommen. Jetzt sichern.</span>
          <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
        </Link>
      )}

      {deload && (
        <div className="karte space-y-3 border-akzent p-4">
          <div>
            <div className="font-semibold">Deload-Woche</div>
            <p className="mt-1 text-sm text-gedimmt">
              {block.done === 0 && block.blockNo > 1 ? `Block ${block.blockNo - 1} ist geschafft. ` : ''}Bis{' '}
              {new Date(settings.deloadUntil!).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}{' '}
              {settings.deloadMode === 'halfWeight' ? 'trainierst du mit halbem Gewicht' : 'machst du jede Übung nur einen Satz, das Gewicht bleibt'}.
              Ampel und Tipps pausieren so lange.
            </p>
          </div>
          <button type="button" className="taste w-full text-gedimmt" onClick={() => void setDeload(db, false)}>
            Deload beenden
          </button>
        </div>
      )}

      {tip && !deload && (
        <div className="karte space-y-3 p-4">
          <div className="flex gap-3">
            <Lightbulb size={20} className="mt-0.5 shrink-0 text-gelb" aria-hidden />
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-gedimmt">Tipp der Woche</div>
              <p className="mt-1 text-sm">{tip.text}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              className="taste-akzent"
              onClick={async () => {
                const target = await acceptTip(db, tip)
                if (target) navigate(target)
              }}
            >
              {tip.type === 'swap' ? 'Tauschen' : tip.type === 'skip' ? 'Kürzen' : 'Einplanen'}
            </button>
            <button type="button" className="taste" onClick={() => void dismissTip(db, tip.id)}>
              Nein danke
            </button>
          </div>
        </div>
      )}

      {!settings.goalsReviewed && (
        <div className="karte space-y-3 border-akzent p-4">
          <div>
            <div className="font-semibold">Was und worauf trainierst du?</div>
            <p className="mt-1 text-sm text-gedimmt">
              Wähle deine Sportarten (Kraftsport, Calisthenics, Pole Dance, Tanzen, Stretching) und je Muskelgruppe dein Ziel: Muskelaufbau, Kraft,
              Kraftausdauer oder Erhalt. Daran richten sich Plan, Ampel und Empfehlungen aus. Beides lässt sich jederzeit ändern.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Link to="/profil" className="taste-akzent" onClick={() => void db.settings.update('main', { goalsReviewed: true })}>
              Profil einrichten
            </Link>
            <button type="button" className="taste" onClick={() => void db.settings.update('main', { goalsReviewed: true })}>
              Standard lassen
            </button>
          </div>
        </div>
      )}

      {settings.goalsReviewed && !settings.homeGear && (
        <div className="karte space-y-3 border-akzent p-4">
          <div>
            <div className="font-semibold">Was hast du zu Hause?</div>
            <p className="mt-1 text-sm text-gedimmt">
              Klimmzugstange, Griffe, Bänder, Kurzhanteln: Mit der Angabe bekommst du zu Hause passende Übungen und Alternativen vorgeschlagen.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Link to="/profil" className="taste-akzent">
              Equipment angeben
            </Link>
            <button type="button" className="taste" onClick={() => void db.settings.update('main', { homeGear: [] })}>
              Nichts davon
            </button>
          </div>
        </div>
      )}

      {running && (
        <Link to={`/training/${running.id}`} className="karte flex items-center gap-3 border-akzent bg-akzent/10 p-4 active:opacity-70">
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold uppercase tracking-wider text-akzent">Training läuft</div>
            <div className="truncate text-lg font-semibold">{running.templateName ?? 'Freies Workout'}</div>
            <div className="text-xs text-gedimmt">
              seit {sessionMinutes(running, now)} Min. · {setsLabel(setCounts.get(running.id) ?? 0)}
            </div>
          </div>
          <span className="taste-akzent">Weiter</span>
        </Link>
      )}

      {!running && (
        <section className="space-y-3">
          <h2 className="ueberschrift">Was jetzt?</h2>

          {suggestion.status === 'skippedToday' && !forceTrain && (
            <div className="karte space-y-3 p-4">
              <p className="text-sm">
                Heute ausgelassen{todaysSkip ? ` (${REASON_LABEL[todaysSkip.reason]})` : ''}. Kein Problem, das Volumen-Fenster
                rollt weiter und die nächsten Vorschläge berücksichtigen das.
              </p>
              <button type="button" className="taste w-full" onClick={() => void unskipToday(db)}>
                Doch trainieren
              </button>
            </div>
          )}

          {(suggestion.status === 'doneToday' || suggestion.status === 'rest') && !forceTrain && (
            <div className="karte space-y-3 p-4">
              <p className="text-sm">{suggestion.note}</p>
              <button type="button" className="taste w-full" onClick={() => setForceTrain(true)}>
                Trotzdem Vorschläge zeigen
              </button>
            </div>
          )}

          {showOptions && (
            <>
              <div className="flex gap-2">
                <div className="flex flex-1 rounded-xl bg-hoch p-1" role="group" aria-label="Ort">
                  {(['gym', 'home'] as const).map((l) => (
                    <button
                      key={l}
                      type="button"
                      onClick={() => choose({ location: l })}
                      aria-pressed={choice.location === l}
                      className={`min-h-10 flex-1 rounded-lg text-sm font-semibold ${choice.location === l ? 'bg-akzent text-grund' : 'text-gedimmt'}`}
                    >
                      {LOCATION_LABEL[l]}
                    </button>
                  ))}
                </div>
                <label className="flex-1">
                  <span className="sr-only">Zeit</span>
                  <select value={choice.minutes} onChange={(e) => choose({ minutes: Number(e.target.value) })} className="feld">
                    {[...new Set([...MINUTE_CHOICES, choice.minutes])]
                      .sort((a, b) => a - b)
                      .map((m) => (
                        <option key={m} value={m}>
                          {m} Min. Zeit
                        </option>
                      ))}
                  </select>
                </label>
              </div>

              {suggestion.status === 'train' && suggestion.note && <p className="text-sm text-gedimmt">{suggestion.note}</p>}

              <p className="text-xs text-gedimmt">
                {planned ? 'Die Empfehlung kommt aus deinem Wochenplan. ' : ''}Tippe ein Workout an, um es anzusehen, anzupassen und zu starten.
              </p>

              {options.length === 0 ? (
                <p className="karte p-4 text-sm text-gedimmt">
                  Für {LOCATION_LABEL[choice.location]} und {choice.minutes} Minuten passt keine Vorlage. Gib mehr Zeit an oder starte
                  ein freies Workout.
                </p>
              ) : (
                options.map((o, i) => (
                  <OptionCard key={o.template.id} option={o} name={o === planned ? plannedName : undefined} primary={i === 0} onOpen={() => open(o)} />
                ))
              )}

              {suggestion.status === 'train' &&
                (skipOpen ? (
                  <div className="karte space-y-3 p-4">
                    <p className="text-sm">Warum fällt es heute aus?</p>
                    <div className="flex flex-wrap gap-2">
                      {SKIP_REASONS.map(([reason, label]) => (
                        <button
                          key={reason}
                          type="button"
                          className="taste"
                          onClick={() => {
                            void skipToday(db, reason, options[0]?.template.id)
                            setSkipOpen(false)
                          }}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <button type="button" className="min-h-10 text-sm text-gedimmt" onClick={() => setSkipOpen(false)}>
                      Doch nicht auslassen
                    </button>
                  </div>
                ) : (
                  <button type="button" className="taste w-full text-gedimmt" onClick={() => setSkipOpen(true)}>
                    Heute auslassen
                  </button>
                ))}
            </>
          )}

          <div className="grid grid-cols-2 gap-2">
            <Link to="/plan" className="taste">
              Andere Vorlage
            </Link>
            <button type="button" className="taste" onClick={() => void startFree()}>
              Freies Workout
            </button>
          </div>
        </section>
      )}

      {skills.length > 0 && (
        <section className="space-y-3">
          <h2 className="ueberschrift">Skills</h2>
          <Link to="/skills" className={`karte flex min-h-14 items-center gap-3 px-4 py-3 active:opacity-70 ${skillReady ? 'border-gruen' : ''}`}>
            <div className="min-w-0 flex-1">
              <div className="font-medium">{skillReady ? `${skillReady.name}: bereit für die nächste Stufe` : `${skills.length} Skills mit Stufen`}</div>
              <div className="mt-0.5 truncate text-xs text-gedimmt">{skills.map((s) => s.name).join(', ')}</div>
            </div>
            <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
          </Link>
        </section>
      )}

      {stretchGoal !== undefined && (
        <section className="space-y-3">
          <h2 className="ueberschrift">Stretching</h2>
          <Link to="/dehnen" className="karte flex min-h-14 items-center gap-3 px-4 py-3 active:opacity-70">
            <div className="min-w-0 flex-1">
              <div className="font-medium tabular-nums">
                {stretchMinutes} / {stretchGoal} Min. in den letzten 7 Tagen
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-hoch">
                <div
                  className={`h-full rounded-full ${stretchMinutes >= stretchGoal ? 'bg-gruen' : 'bg-akzent'}`}
                  style={{ width: `${Math.min(100, (stretchMinutes / Math.max(1, stretchGoal)) * 100)}%` }}
                />
              </div>
            </div>
            <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
          </Link>
        </section>
      )}

      {activities.length > 0 && (
        <section className="space-y-3">
          <h2 className="ueberschrift">Einheiten</h2>
          <div className="karte space-y-3 p-4">
            {activities.map((m) => {
              const goal = profile?.find((p) => p.sport === m.id)?.sessionsPerWeek ?? DEFAULT_SESSIONS_PER_WEEK
              const done = activityCount(history.sessions, m.id, addDays(now, -7), now)
              return (
                <div key={m.id}>
                  <div className="flex justify-between gap-3 text-sm">
                    <span className="font-medium">{m.name}</span>
                    <span className="tabular-nums text-gedimmt">
                      {done} / {goal} in den letzten 7 Tagen
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-hoch">
                    <div className={`h-full rounded-full ${done >= goal ? 'bg-gruen' : 'bg-akzent'}`} style={{ width: `${Math.min(100, (done / goal) * 100)}%` }} />
                  </div>
                </div>
              )
            })}
          </div>
          {unit ? (
            <div className="karte space-y-3 border-akzent p-4">
              <div className="font-semibold">{unit.module.name}</div>
              <div>
                <div className="mb-1 text-xs text-gedimmt">Dauer in Minuten</div>
                <div className="flex">
                  <Stepper value={unit.minutes} step={15} label="Dauer in Minuten" onChange={(v) => setUnit({ ...unit, minutes: Math.max(5, Math.round(v)) })} />
                </div>
              </div>
              <EffortPicker value={unit.effort} onChange={(effort) => setUnit({ ...unit, effort })} />
              <input type="date" aria-label="Tag der Einheit" className="feld" max={today} value={unit.day} onChange={(e) => setUnit({ ...unit, day: e.target.value || unit.day })} />
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  className="taste-akzent"
                  disabled={unit.day > today}
                  onClick={async () => {
                    // heute: gerade zu Ende gegangen; an früheren Tagen: abends
                    const start = unit.day === today ? new Date(now.getTime() - unit.minutes * 60_000) : new Date(`${unit.day}T19:00:00`)
                    await logActivity(db, unit.module.id, { start, minutes: unit.minutes, effort: unit.effort })
                    setUnit(null)
                  }}
                >
                  Eintragen
                </button>
                <button type="button" className="taste" onClick={() => setUnit(null)}>
                  Abbrechen
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {activities.map((m) => (
                <button key={m.id} type="button" className="taste" onClick={() => setUnit({ module: m, minutes: m.activity!.defaultMinutes, effort: 3, day: today })}>
                  {m.name} eintragen
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="ueberschrift">Volumen, letzte 7 Tage</h2>
          <div className="flex shrink-0 rounded-lg bg-hoch p-0.5" role="group" aria-label="Ansicht">
            {(
              [
                ['body', 'Körper'],
                ['bars', 'Balken'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={volumeView === id}
                onClick={() => {
                  setVolumeView(id)
                  localStorage.setItem('pumpi.volumen', id)
                }}
                className={`min-h-9 rounded-md px-3 text-xs font-semibold ${volumeView === id ? 'bg-akzent text-grund' : 'text-gedimmt'}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="karte p-4">
          {volumeView === 'body' ? (
            <MuscleMap muscles={suggestion.volume.muscles} targets={targets} />
          ) : (
            <VolumeBars targets={targets} groups={suggestion.volume.groups} />
          )}
          {deload && <p className="mt-4 text-xs text-gedimmt">Deload-Woche: Diese Sätze zählen nicht mit, rote Balken sind jetzt in Ordnung.</p>}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="ueberschrift">Letzte Trainings</h2>
        {past.length === 0 ? (
          <p className="karte p-4 text-sm text-gedimmt">Noch kein Training geloggt.</p>
        ) : (
          <ul className="space-y-2">
            {past.map((s) => (
              <li key={s.id}>
                <Link to={`/training/${s.id}`} className="karte flex min-h-14 items-center gap-3 px-4 py-3 active:opacity-70">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{s.templateName ?? 'Freies Workout'}</div>
                    <div className="mt-0.5 text-xs text-gedimmt">
                      {new Date(s.startedAt).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' })} ·{' '}
                      {s.stretch ? minutesText(heldSeconds(s.stretch)) : sessionMinutes(s)} Min. ·{' '}
                      {s.stretch ? (s.stretch.length === 1 ? '1 Position' : `${s.stretch.length} Positionen`) : s.activity ? `Anstrengung ${s.activity.effort} von 5` : setsLabel(setCounts.get(s.id) ?? 0)}
                      {s.status === 'aborted' && ' · abgebrochen'}
                    </div>
                  </div>
                  <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
