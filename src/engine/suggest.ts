import type { Exercise, Location, MuscleId, Session, SetLog, Settings, SkipEvent, VolumeTarget, WorkoutTemplate } from '../types.ts'
import { fitToMinutes } from './duration.ts'
import { generateWorkout } from './generate.ts'
import { lastLoads, type MuscleBlock } from './recovery.ts'
import { scoreCandidate, type Candidate, type PlanState, type ScoreContext, type Scored } from './score.ts'
import { HOUR_MS, addDays, dayKey, formatDayTime, windowStart } from './time.ts'
import { ampel, loggedVolume, type VolumeCount } from './volume.ts'

/** „Beine Home" hält die Beine nur auf Stand und kommt nur ins Spiel, wenn sie sonst zu kurz kommen. */
export const LEGS_FALLBACK_TEMPLATE_ID = 'beine-home'
export const DEFAULT_MAX_CONSECUTIVE_DAYS = 5

export interface SuggestInput {
  now: Date
  location: Location
  maxMinutes: number
  exercises: Map<string, Exercise>
  templates: WorkoutTemplate[]
  targets: VolumeTarget[]
  settings: Settings
  /** Logs mindestens der letzten 7 Tage */
  logs: SetLog[]
  /** beendete und abgebrochene Trainings, nicht das laufende */
  sessions: Pick<Session, 'startedAt' | 'templateId'>[]
  skips: Pick<SkipEvent, 'date'>[]
  /** Erholungszeiten aus Sport-Einheiten und Muskelkater (engine/sportLoad.ts) */
  blocks?: MuscleBlock[]
}

export interface Option extends Scored {
  /** Begründung in einem Satz */
  reason: string
}

export type SuggestStatus = 'train' | 'rest' | 'doneToday' | 'skippedToday'

export interface Suggestion {
  status: SuggestStatus
  /** Erklärung zum Status, z. B. warum ein Ruhetag empfohlen wird */
  note?: string
  /** Empfehlung zuerst, dann bis zu zwei Alternativen */
  options: Option[]
  /** Sätze im 7-Tage-Fenster */
  volume: VolumeCount
  loads: Map<MuscleId, Date>
}

function sinceText(last: Date | undefined, now: Date): string {
  if (!last) return ''
  const hours = (now.getTime() - last.getTime()) / HOUR_MS
  if (hours < 36) return `, letzte Belastung vor ${Math.max(1, Math.round(hours))} Std.`
  return `, letzte Belastung vor ${Math.round(hours / 24)} Tagen`
}

/** Begründung in einem Satz, z. B. „Quads 2 von 8, Hamstrings 0 von 6 Sätzen in den letzten 7 Tagen …". */
export function reasonFor(scored: Scored, state: PlanState, now: Date): string {
  const parts: string[] = []
  const top = scored.gains.slice(0, 2)
  if (top.length === 0) {
    parts.push('Alle Wochenziele sind schon erreicht, das wäre Zusatzvolumen')
  } else {
    const list = top.map((g) => `${g.target.label} ${fmt(state.volume.groups[g.target.id] ?? 0)} von ${g.target.targetMin}`).join(', ')
    const first = top[0].target
    const last = first.muscles.map((m) => state.loads.get(m)).reduce<Date | undefined>((a, d) => (d && (!a || d > a) ? d : a), undefined)
    parts.push(`${list} Sätzen in den letzten 7 Tagen${sinceText(last, now)}`)
  }
  if (scored.trimmed.length > 0) parts.push(`gekürzt um ${scored.trimmed.join(', ')}`)
  if (scored.blocked.length > 0) {
    const b = scored.blocked.reduce((a, x) => (x.readyAt > a.readyAt ? x : a))
    parts.push(`belastet Muskeln, die erst ab ${formatDayTime(b.readyAt)} wieder erholt sind`)
  }
  if (scored.template.id === LEGS_FALLBACK_TEMPLATE_ID) parts.push('hält die Beine auf Stand')
  return parts.join('; ') + '.'
}

function fmt(n: number): string {
  return (Math.round(n * 10) / 10).toString().replace('.', ',')
}

/** Stand aus der Historie: Volumen im Fenster und letzte Belastung je Muskel. */
export function stateFromHistory(
  input: Pick<SuggestInput, 'now' | 'logs' | 'exercises' | 'targets' | 'settings' | 'blocks'>,
): PlanState {
  return {
    volume: loggedVolume(input.logs, input.exercises, input.targets, windowStart(input.now), input.now),
    loads: lastLoads(input.logs, input.exercises, input.now, { lightSameDay: true }),
    blocks: input.blocks,
    targets: input.targets,
    settings: input.settings,
    exercises: input.exercises,
  }
}

/** Beine zu Hause nur, wenn Quads oder Hamstrings im roten Bereich sind. */
export function legsHomeAllowed(state: PlanState): boolean {
  return state.targets.some(
    (t) => (t.muscles.includes('quads') || t.muscles.includes('hamstrings')) && ampel(state.volume.groups[t.id] ?? 0, t) === 'rot',
  )
}

/** Alle Kandidaten für Ort und Zeit, bewertet und absteigend sortiert. Auch der Wochenplaner nutzt das. */
export function rankCandidates(
  state: PlanState,
  templates: WorkoutTemplate[],
  ctx: ScoreContext & { maxMinutes: number },
): Scored[] {
  const candidates: Candidate[] = []
  for (const t of templates) {
    if (t.location !== ctx.location || t.source === 'generated') continue
    if (t.id === LEGS_FALLBACK_TEMPLATE_ID && !ctx.legsHomeAllowed) continue
    const fitted = fitToMinutes(t, state.exercises, ctx.maxMinutes, state.settings.durationFactor)
    if (fitted) candidates.push(fitted)
  }
  const generated = generateWorkout(state, ctx)
  if (generated) candidates.push({ template: generated, trimmed: [] })
  return candidates.map((c) => scoreCandidate(c, state, ctx)).sort((a, b) => b.score - a.score)
}

/** Ein zusammengestelltes Workout muss so viel besser sein als die beste Vorlage, um als Alternative zu erscheinen. */
export const GENERATED_MARGIN = 1.25

/**
 * Empfehlung plus bis zu zwei Alternativen aus der sortierten Liste. Vorlagen haben Vorrang
 * (Konstanz für die Progression). Das zusammengestellte Workout ist Ersatz: Es wird Empfehlung,
 * wenn keine Vorlage etwas Offenes deckt, und Alternative, wenn es deutlich mehr deckt.
 */
export function pickOptions(ranked: Scored[]): Scored[] {
  const isGenerated = (r: Scored) => r.template.source === 'generated'
  const generated = ranked.find(isGenerated)
  const templates = ranked.filter((r) => !isGenerated(r))
  const useful = templates.filter((r) => r.gains.length > 0)
  if (useful.length === 0) {
    if (generated && generated.gains.length > 0) return [generated, ...templates.slice(0, 2)]
    return templates.slice(0, 3)
  }
  if (generated && generated.score > useful[0].score * GENERATED_MARGIN) return [...useful.slice(0, 2), generated]
  return useful.slice(0, 3)
}

/**
 * Was jetzt am sinnvollsten ist: eine Empfehlung plus bis zu zwei Alternativen, jeweils begründet.
 * Höchstens ein Workout pro Tag; nach zu vielen Trainingstagen am Stück wird ein Ruhetag empfohlen.
 */
export function suggest(input: SuggestInput): Suggestion {
  const { now } = input
  const state = stateFromHistory(input)
  const today = dayKey(now)

  const trainedDays = new Set(input.sessions.map((s) => dayKey(new Date(s.startedAt))))
  const lastTemplateIds = [...input.sessions].sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1)).map((s) => s.templateId)

  const ranked = rankCandidates(state, input.templates, {
    at: now,
    location: input.location,
    maxMinutes: input.maxMinutes,
    legsHomeAllowed: legsHomeAllowed(state),
    lastTemplateIds,
    slotMatch: 'weekday',
  })
  const useful = ranked.filter((r) => r.gains.length > 0)
  const options = pickOptions(ranked).map((r) => ({ ...r, reason: reasonFor(r, state, now) }))

  let status: SuggestStatus = 'train'
  let note: string | undefined
  const maxDays = input.settings.maxConsecutiveDays ?? DEFAULT_MAX_CONSECUTIVE_DAYS
  let streak = 0
  while (trainedDays.has(dayKey(addDays(now, -(streak + 1))))) streak++

  if (trainedDays.has(today)) {
    status = 'doneToday'
    note = 'Heute hast du schon trainiert. Ein zweites Workout baut darauf auf: Es nimmt, was heute noch nicht oder nur kurz dran war.'
  } else if (input.skips.some((s) => dayKey(new Date(s.date)) === today)) {
    status = 'skippedToday'
  } else if (streak >= maxDays) {
    status = 'rest'
    note = `Du hast ${streak} Tage am Stück trainiert. Heute ist ein Ruhetag sinnvoll.`
  } else if (useful.length === 0) {
    note = 'Alle Wochenziele sind erreicht. Ein Training heute wäre Zusatzvolumen.'
  }

  return { status, note, options, volume: state.volume, loads: state.loads }
}

/** Block-Fortschritt: beendete Trainings zählen, nach `blockLength` beginnt der nächste Block. */
export function blockProgress(completedSessions: number, blockLength: number): { blockNo: number; done: number; length: number } {
  const length = Math.max(1, blockLength)
  return { blockNo: Math.floor(completedSessions / length) + 1, done: completedSessions % length, length }
}
