import { MUSCLE_SHORT } from '../seed/exercises.ts'
import type { MuscleBlock } from './recovery.ts'
import { templateOfKind } from '../sports/profile.ts'
import type { Exercise, Location, MuscleId, Session, SetLog, Settings, SkipEvent, TrainingKind, VolumeTarget, WorkoutTemplate } from '../types.ts'
import { fitToMinutes } from './duration.ts'
import { scoreCandidate, type PlanState, type Scored } from './score.ts'
import { LEGS_FALLBACK_TEMPLATE_ID, legsHomeAllowed, rankCandidates, reasonFor, stateFromHistory, type Option } from './suggest.ts'
import { addDays, dayKey, formatDayTime, isoWeekday, startOfDay, weekStartOf } from './time.ts'
import { tuneWeek } from './tune.ts'
import { estimateMinutes } from './duration.ts'
import { groupWeight, loggedVolume, type VolumeCount } from './volume.ts'

/** Gewichte der Wochenbewertung: Was am Ende der Woche zählt, über die Einzelbewertung der Termine hinaus. */
export const W_WEEK = {
  /** Abzug für den Anteil, der einer Gruppe am Wochenende zum Ziel fehlt */
  shortfall: 24,
  /** Abzug für den Anteil, um den eine Gruppe am Wochenende über der Obergrenze ihres Ziels liegt */
  overshoot: 12,
  /** zusätzlicher Abzug, wenn eine Gruppe unter ihrem Minimum bleibt */
  belowMinimum: 8,
  /** Bonus je Gruppe, die an mindestens zwei Tagen der Woche trainiert wird */
  twicePerWeek: 0.5,
  /** Abzug, wenn dieselbe Vorlage in einer Woche zweimal drankommt */
  repeatInWeek: 6,
}

const BEAM_WIDTH = 12
const BRANCH = 4

export interface PlanSlot {
  id: string
  start: Date
  location: Location
  maxMinutes: number
  /** vom Nutzer fest gewählte Vorlage */
  pinnedTemplateId?: string
  /** für diesen Termin angepasstes Workout: steht fest und wird weder getauscht noch gekürzt */
  custom?: WorkoutTemplate
  /** false: erledigt, abgesagt oder verpasst. Zählt nur noch für die Wochen-Hinweise. */
  open: boolean
  /** nur Kraft- oder nur Calisthenics-Workouts; fehlt: beides möglich */
  kind?: TrainingKind
}

/** Fester Termin einer Einheiten-Sportart (Kurs) mit den Hauptmuskeln der Sportart. */
export interface Course {
  start: Date
  name: string
  muscles: MuscleId[]
}

export interface PlanInput {
  now: Date
  slots: PlanSlot[]
  /** kommende Kurse: der Planer warnt, wenn ein Training am selben Tag davor dieselben Muskeln belastet */
  courses?: Course[]
  /** Erholungszeiten aus Sport-Einheiten (auch kommenden Kursen) und Muskelkater */
  blocks?: MuscleBlock[]
  exercises: Map<string, Exercise>
  templates: WorkoutTemplate[]
  targets: VolumeTarget[]
  settings: Settings
  logs: SetLog[]
  sessions: Pick<Session, 'startedAt' | 'templateId'>[]
}

export interface Assignment {
  slot: PlanSlot
  /** fehlt, wenn der Termin frei bleibt (siehe `note`) */
  option?: Option
  pinned: boolean
  /** das Workout wurde für diesen Termin angepasst */
  adjusted?: boolean
  /** was sonst an diesem Termin ginge, bestes zuerst */
  alternatives: Option[]
  note?: string
}

export interface WeekSummary {
  /** Montag der Woche, 'YYYY-MM-DD' */
  weekStart: string
  /**
   * Nur in Wochen mit „Workouts neu vorschlagen": true, wenn der rein auf die Ziele optimierte Plan die Ziele gleichmäßiger
   * trifft und deshalb gilt; false, wenn der gewohnte Plan schon mindestens so gut ist und bleibt.
   */
  optimized?: boolean
  /** Sätze der Woche: geloggte plus geplante */
  volume: VolumeCount
  warnings: string[]
}

export interface Plan {
  assignments: Assignment[]
  weeks: WeekSummary[]
}

interface Step {
  slot: PlanSlot
  at: Date
  state: PlanState
  chosen?: Scored
  ranked: Scored[]
  pinned: boolean
  adjusted?: boolean
  note?: string
}

interface Node {
  synthetic: SetLog[]
  steps: Step[]
  score: number
  lastTemplateIds: (string | undefined)[]
}

const weekKey = (d: Date) => dayKey(weekStartOf(d))

/** Die geplanten Sätze eines Workouts als Logs, damit Fenster und Erholung wie bei echten Trainings rechnen. */
function syntheticLogs(slot: PlanSlot, at: Date, template: WorkoutTemplate): SetLog[] {
  const logs: SetLog[] = []
  let minute = 2
  for (const te of template.exercises) {
    for (let set = 1; set <= te.sets; set++) {
      logs.push({
        id: `plan:${slot.id}:${te.exerciseId}:${set}`,
        sessionId: `plan:${slot.id}`,
        exerciseId: te.exerciseId,
        setNumber: set,
        weightKg: 0,
        reps: te.repMin,
        loggedAt: new Date(at.getTime() + minute++ * 60_000).toISOString(),
      })
    }
  }
  return logs
}

/**
 * Belegt die offenen Termine mit Workouts. Derselbe Bewertungskern wie die Empfehlung auf dem
 * Startbildschirm, Termin für Termin vorwärts gerechnet; eine Beam Search hält mehrere Varianten
 * offen, damit ein früher Termin nicht verbaut, was die Woche als Ganzes braucht.
 */
export function planSlots(input: PlanInput): Plan {
  const normal = planOnce(input, new Set())
  const wanted = (input.settings.goalWeeks ?? []).filter((key) => input.slots.some((s) => s.open && weekKey(s.start) === key))
  if (wanted.length === 0) return normal
  // „Workouts neu vorschlagen": rein nach den Zielen planen, aber nur übernehmen, wenn das die Ziele wirklich gleichmäßiger trifft
  const goals = planOnce(input, new Set(wanted))
  const measure = (plan: Plan) => plan.weeks.filter((w) => wanted.includes(w.weekStart)).reduce((sum, w) => sum + unevenness(w.volume, input.targets), 0)
  // dazu darf die schwächste Gruppe nicht schwächer werden: sonst wäre die Summe besser, aber eine Gruppe stünde weiter weg als vorher
  const weakest = (plan: Plan) =>
    Math.min(...plan.weeks.filter((w) => wanted.includes(w.weekStart)).flatMap((w) => input.targets.filter((t) => t.targetMin > 0).map((t) => Math.min(1, (w.volume.groups[t.id] ?? 0) / t.targetMin))))
  const better = measure(goals) < measure(normal) - 1e-6 && weakest(goals) >= weakest(normal) - 1e-6
  const plan = better ? goals : normal
  for (const w of plan.weeks) if (wanted.includes(w.weekStart)) w.optimized = better
  return plan
}

/**
 * Wie ungleichmäßig eine Woche ihre Ziele trifft: Summe der quadrierten Anteile, die je Gruppe zum Ziel fehlen oder über der
 * Obergrenze liegen. Quadriert, damit eine Gruppe bei 40 % schwerer wiegt als drei Gruppen bei 80 %. 0 = alles im Ziel.
 */
export function unevenness(volume: VolumeCount, targets: VolumeTarget[]): number {
  let sum = 0
  for (const t of targets) {
    const sets = volume.groups[t.id] ?? 0
    const under = Math.max(0, t.targetMin - sets) / Math.max(1, t.targetMin)
    const over = Math.max(0, sets - t.targetMax) / Math.max(1, t.targetMax)
    sum += under * under + over * over
  }
  return sum
}

function planOnce(input: PlanInput, goalWeeks: Set<string>): Plan {
  const { now, exercises, templates, targets, settings } = input
  const open = input.slots.filter((s) => s.open).sort((a, b) => a.start.getTime() - b.start.getTime())
  const gymWeeks = new Set(input.slots.filter((s) => s.location === 'gym').map((s) => weekKey(s.start)))
  const trainedDays = new Set(input.sessions.map((s) => dayKey(new Date(s.startedAt))))
  const forced = standardWeeks(input, trainedDays)
  const count = (keys: string[]) => keys.reduce((m, k) => m.set(k, (m.get(k) ?? 0) + 1), new Map<string, number>())
  const trainedPerDay = count(input.sessions.map((s) => dayKey(new Date(s.startedAt))))
  const slotsPerDay = count(input.slots.map((s) => dayKey(s.start)))
  const allLogs = (node: Node) => (node.synthetic.length ? input.logs.concat(node.synthetic) : input.logs)

  function expand(node: Node, slot: PlanSlot, at: Date): Step[] {
    const state = stateFromHistory({ now: at, logs: allLogs(node), exercises, targets, settings, blocks: input.blocks })
    const base = { slot, at, state, ranked: [] as Scored[], pinned: false }
    const day = dayKey(slot.start)
    // Ein Training je Termin: Hat der Tag zwei Termine (bewusst so geplant), bekommt auch der zweite ein Workout.
    const taken = (trainedPerDay.get(day) ?? 0) + node.steps.filter((s) => s.chosen && dayKey(s.slot.start) === day).length
    if (taken >= Math.max(1, slotsPerDay.get(day) ?? 1)) {
      return [{ ...base, note: 'An diesem Tag ist schon ein Training geplant.' }]
    }
    const week = weekKey(slot.start)
    const legsPlanned = node.steps.some((s) => s.chosen?.template.id === LEGS_FALLBACK_TEMPLATE_ID && weekKey(s.slot.start) === week)
    const ctx = {
      at,
      location: slot.location,
      maxMinutes: slot.maxMinutes,
      // Beine zu Hause nur in Wochen ganz ohne Gym-Termin, und dann höchstens einmal
      legsHomeAllowed: !gymWeeks.has(week) && !legsPlanned && legsHomeAllowed(state),
      lastTemplateIds: node.lastTemplateIds,
      slotMatch: 'weekday' as const,
      goalsOnly: goalWeeks.has(week),
    }
    // Termin nur für Kraft oder nur für Calisthenics: die App wählt dann nur aus diesen Workouts.
    // Gibt es davon an diesem Ort keines, gilt die Einschränkung nicht, damit der Termin nicht leer bleibt.
    const ofKind = slot.kind ? templates.filter((t) => t.location === slot.location && t.source !== 'generated' && templateOfKind(t, slot.kind)) : []
    const all = rankCandidates(state, ofKind.length > 0 ? templates.filter((t) => templateOfKind(t, slot.kind)) : templates, ctx)
    const ranked = ofKind.length > 0 ? all.filter((r) => r.template.source !== 'generated') : all

    if (slot.custom) {
      const chosen = scoreCandidate({ template: slot.custom, trimmed: [] }, state, { ...ctx, location: slot.custom.location })
      const note = chosen.minutes > slot.maxMinutes ? `Angepasst: dauert ca. ${chosen.minutes} Min., der Termin hat ${slot.maxMinutes}.` : undefined
      return [{ ...base, chosen, ranked, pinned: !!slot.pinnedTemplateId, adjusted: true, note }]
    }

    const forcedTemplate = slot.pinnedTemplateId || ctx.goalsOnly ? undefined : forced.get(slot.id)
    if (forcedTemplate && (ofKind.length === 0 || templateOfKind(forcedTemplate, slot.kind))) {
      return [{ ...base, chosen: scoreCandidate({ template: forcedTemplate, trimmed: [] }, state, ctx), ranked }]
    }

    const pinnedTemplate = slot.pinnedTemplateId ? templates.find((t) => t.id === slot.pinnedTemplateId) : undefined
    if (pinnedTemplate) {
      const fitted = fitToMinutes(pinnedTemplate, exercises, slot.maxMinutes, settings.durationFactor)
      const chosen = scoreCandidate(fitted ?? { template: pinnedTemplate, trimmed: [] }, state, { ...ctx, location: pinnedTemplate.location })
      const notes: string[] = []
      if (!fitted) notes.push(`dauert ca. ${chosen.minutes} Min., der Termin hat ${slot.maxMinutes}`)
      if (pinnedTemplate.location !== slot.location) notes.push('ist für den anderen Ort gedacht')
      return [{ ...base, chosen, ranked, pinned: true, note: notes.length ? `Selbst gewählt: ${notes.join(' und ')}.` : undefined }]
    }

    const isGenerated = (r: Scored) => r.template.source === 'generated'
    const fromTemplates = ranked.filter((r) => !isGenerated(r))
    const useful = fromTemplates.filter((r) => r.gains.length > 0)
    let choices = (ctx.goalsOnly ? ranked.filter((r) => r.gains.length > 0) : useful).slice(0, BRANCH)
    if (choices.length === 0) {
      const generated = ranked.find((r) => isGenerated(r) && r.gains.length > 0)
      choices = generated ? [generated] : fromTemplates.slice(0, 1)
    }
    if (choices.length === 0) return [{ ...base, note: `In ${slot.maxMinutes} Minuten passt hier kein Workout.` }]
    return choices.map((chosen) => ({ ...base, chosen, ranked }))
  }

  function weekObjective(node: Node, weekStart: Date): number {
    const end = addDays(weekStart, 7)
    const logs = allLogs(node)
    const volume = loggedVolume(logs, exercises, targets, weekStart, end)
    const from = weekStart.toISOString()
    const to = end.toISOString()
    const days = new Map<string, Set<string>>()
    for (const l of logs) {
      if (l.isDeload || l.loggedAt < from || l.loggedAt >= to) continue
      const ex = exercises.get(l.exerciseId)
      if (!ex) continue
      for (const t of targets) {
        if (groupWeight(ex, t.muscles) <= 0) continue
        if (!days.has(t.id)) days.set(t.id, new Set())
        days.get(t.id)!.add(dayKey(new Date(l.loggedAt)))
      }
    }
    let score = 0
    for (const t of targets) {
      const sets = volume.groups[t.id] ?? 0
      score -= (Math.max(0, t.targetMin - sets) / Math.max(1, t.targetMin)) * W_WEEK.shortfall
      score -= (Math.max(0, sets - t.targetMax) / Math.max(1, t.targetMax)) * W_WEEK.overshoot
      if (sets < t.minimum) score -= W_WEEK.belowMinimum
      if ((days.get(t.id)?.size ?? 0) >= 2) score += W_WEEK.twicePerWeek
    }
    return score
  }

  let beam: Node[] = [
    {
      synthetic: [],
      steps: [],
      score: 0,
      lastTemplateIds: [...input.sessions].sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1)).map((s) => s.templateId),
    },
  ]
  open.forEach((slot, i) => {
    const at = slot.start < now ? now : slot.start
    const next: Node[] = []
    for (const node of beam) {
      for (const step of expand(node, slot, at)) {
        const t = step.chosen?.template
        next.push({
          synthetic: t ? node.synthetic.concat(syntheticLogs(slot, at, t)) : node.synthetic,
          steps: [...node.steps, step],
          score:
            node.score +
            (step.chosen?.score ?? 0) -
            (t && t.source !== 'generated' && node.steps.some((s) => s.chosen?.template.id === t.id && weekKey(s.slot.start) === weekKey(slot.start))
              ? W_WEEK.repeatInWeek
              : 0),
          lastTemplateIds: t ? [t.source === 'generated' ? undefined : t.id, ...node.lastTemplateIds] : node.lastTemplateIds,
        })
      }
    }
    const following = open[i + 1]
    if (!following || weekKey(following.start) !== weekKey(slot.start)) {
      const weekStart = weekStartOf(slot.start)
      for (const node of next) node.score += weekObjective(node, weekStart)
    }
    beam = next.sort((a, b) => b.score - a.score).slice(0, BEAM_WIDTH)
  })

  const best = beam[0]
  if (settings.autoTune !== false) tune(best)

  /**
   * Feinabstimmung nach der Auswahl (engine/tune.ts): Sätze so nachlegen, dass alle Gruppen ähnlich nah ans Ziel kommen.
   * Von Hand angepasste Workouts bleiben, wie sie sind.
   */
  function tune(node: Node): void {
    const weeksOfPlan = [...new Set(node.steps.map((s) => weekKey(s.slot.start)))]
    for (const key of weeksOfPlan) {
      const weekStart = startOfDay(new Date(`${key}T00:00:00`))
      const inWeek = node.steps.filter((s) => s.chosen && weekKey(s.slot.start) === key)
      // Von Hand angepasste Workouts bleiben; ein für die Zeit gekürztes Workout bekommt nichts dazu (erst streichen, dann nachlegen wäre widersinnig)
      const steps = inWeek.filter((s) => !s.adjusted && s.chosen!.trimmed.length === 0)
      // was fest steht, zählt wie schon Geloggtes
      const fixed = inWeek.filter((s) => !steps.includes(s)).flatMap((s) => syntheticLogs(s.slot, s.at, s.chosen!.template))
      const logged = loggedVolume(input.logs.concat(fixed), exercises, targets, weekStart, addDays(weekStart, 7)).groups
      const tuned = tuneWeek({
        items: steps.map((s) => ({ id: s.slot.id, location: s.chosen!.template.location, maxMinutes: s.slot.maxMinutes, template: s.chosen!.template,
          setsOnly: s.pinned,
          // nicht erholte Muskeln und die Hauptmuskeln eines Kurses später am selben Tag bekommen nichts dazu
          blocked: s.chosen!.blocked
            .map((b) => b.muscle)
            .concat((input.courses ?? []).filter((c) => dayKey(c.start) === dayKey(s.slot.start) && c.start > s.slot.start).flatMap((c) => c.muscles)),
        })),
        logged,
        targets,
        exercises,
        settings,
      })
      for (const s of steps) {
        const template = tuned.get(s.slot.id)
        if (!template) continue
        const added: Record<string, number> = {}
        for (const t of targets) added[t.id] = 0
        for (const te of template.exercises) {
          const ex = exercises.get(te.exerciseId)
          if (ex) for (const t of targets) added[t.id] += te.sets * groupWeight(ex, t.muscles)
        }
        s.chosen = { ...s.chosen!, template, added, minutes: estimateMinutes(template, exercises, settings.durationFactor) }
      }
    }
    node.synthetic = node.steps.flatMap((s) => (s.chosen ? syntheticLogs(s.slot, s.at, s.chosen.template) : []))
  }
  const assignments: Assignment[] = best.steps.map((s) => ({
    slot: s.slot,
    option: s.chosen ? { ...s.chosen, reason: reasonFor(s.chosen, s.state, s.at) } : undefined,
    pinned: s.pinned,
    adjusted: s.adjusted,
    alternatives: s.ranked
      .filter((r) => r.template.id !== s.chosen?.template.id)
      .slice(0, 6)
      .map((r) => ({ ...r, reason: reasonFor(r, s.state, s.at) })),
    note: s.note,
  }))

  const weeks: WeekSummary[] = [...new Set(input.slots.map((s) => weekKey(s.start)))].sort().map((key) => {
    const weekStart = startOfDay(new Date(`${key}T00:00:00`))
    const volume = loggedVolume(allLogs(best), exercises, targets, weekStart, addDays(weekStart, 7))
    const mine = assignments.filter((a) => weekKey(a.slot.start) === key)
    return { weekStart: key, volume, warnings: weekWarnings(key, mine, volume, input, gymWeeks.has(key)) }
  })

  return { assignments, weeks }
}

/**
 * Eine unberührte Woche, deren Termine genau zur Standardwoche passen, bekommt den Standardplan,
 * unabhängig davon, wie die Woche davor lief. Erst wenn Termine fehlen, dazukommen, abgesagt
 * oder schon trainiert sind, verteilt der Planer frei.
 */
function standardWeeks(input: PlanInput, trainedDays: Set<string>): Map<string, WorkoutTemplate> {
  const forced = new Map<string, WorkoutTemplate>()
  const standard = input.templates.filter((t) => t.isStandard && t.preferredSlot)
  if (standard.length === 0) return forced
  const byWeek = new Map<string, PlanSlot[]>()
  for (const s of input.slots) byWeek.set(weekKey(s.start), [...(byWeek.get(weekKey(s.start)) ?? []), s])
  for (const [key, slots] of byWeek) {
    if (slots.length !== standard.length || slots.some((s) => !s.open || s.start < input.now)) continue
    const weekStart = new Date(`${key}T00:00:00`)
    if ([0, 1, 2, 3, 4, 5, 6].some((d) => trainedDays.has(dayKey(addDays(weekStart, d))))) continue
    const pairs: [PlanSlot, WorkoutTemplate][] = []
    for (const t of standard) {
      const slot = slots.find((s) => isoWeekday(s.start) === t.preferredSlot!.weekday && s.location === t.location && !pairs.some(([p]) => p === s))
      const fitted = slot && fitToMinutes(t, input.exercises, slot.maxMinutes, input.settings.durationFactor)
      if (!slot || !fitted || fitted.trimmed.length > 0) break
      pairs.push([slot, t])
    }
    if (pairs.length === standard.length) for (const [slot, t] of pairs) forced.set(slot.id, t)
  }
  return forced
}

function weekWarnings(key: string, assignments: Assignment[], volume: VolumeCount, input: PlanInput, hasGym: boolean): string[] {
  const warnings: string[] = []
  const slotsInWeek = input.slots.filter((s) => weekKey(s.start) === key)
  const anyOpen = slotsInWeek.some((s) => s.open)
  if (!hasGym && slotsInWeek.length > 0) {
    warnings.push(
      assignments.some((a) => a.option?.template.id === LEGS_FALLBACK_TEMPLATE_ID)
        ? 'Kein Gym-Termin: Die Beine werden mit „Beine Home" nur gehalten, nicht aufgebaut.'
        : 'Kein Gym-Termin: Die Beine kommen diese Woche zu kurz.',
    )
  }
  for (const a of assignments) {
    if (a.note) warnings.push(`${formatDayTime(a.slot.start)}: ${a.note}`)
    if (a.option && a.option.blocked.length > 0) {
      const muscles = [...new Set(a.option.blocked.map((b) => MUSCLE_SHORT[b.muscle]))].join(', ')
      warnings.push(`${formatDayTime(a.slot.start)}: ${muscles} noch nicht erholt von der Belastung davor.`)
    }
    if (a.option) warnings.push(...courseClashes(a.slot, a.option.template, input))
  }
  if (anyOpen || slotsInWeek.length === 0) {
    const fmt = (n: number) => (Math.round(n * 10) / 10).toString().replace('.', ',')
    const under = input.targets.filter((t) => (volume.groups[t.id] ?? 0) < t.targetMin)
    if (under.length > 0) {
      const count = slotsInWeek.filter((s) => s.open).length + new Set(input.sessions.filter((s) => weekKey(new Date(s.startedAt)) === key).map((s) => dayKey(new Date(s.startedAt)))).size
      const list = under.map((t) => `${t.label} (${fmt(volume.groups[t.id] ?? 0)} von ${t.targetMin})`).join(', ')
      warnings.push(`Mit ${count} ${count === 1 ? 'Termin' : 'Terminen'} bleiben unter Ziel: ${list}.`)
    }
  }
  return warnings
}

/** Mindestens so viele Sätze auf einen Hauptmuskel des Kurses, damit der Hinweis kommt. */
const CLASH_SETS = 2

/**
 * Training und Kurs am selben Tag, das Training zuerst: Die Erholungsprüfung sieht das nicht, weil sie
 * nur zurückschaut. Trifft das Training die Hauptmuskeln des Kurses, geht man vorbelastet hinein.
 */
function courseClashes(slot: PlanSlot, template: WorkoutTemplate, input: PlanInput): string[] {
  const out: string[] = []
  for (const c of input.courses ?? []) {
    if (dayKey(c.start) !== dayKey(slot.start) || c.start <= slot.start) continue
    const sets = new Map<MuscleId, number>()
    for (const te of template.exercises) {
      for (const m of input.exercises.get(te.exerciseId)?.primaryMuscles ?? []) {
        if (c.muscles.includes(m)) sets.set(m, (sets.get(m) ?? 0) + te.sets)
      }
    }
    const muscles = [...sets].filter(([, n]) => n >= CLASH_SETS).map(([m]) => MUSCLE_SHORT[m])
    if (muscles.length === 0) continue
    out.push(`${formatDayTime(slot.start)}: „${template.name}" belastet ${muscles.join(', ')} vor ${c.name} am selben Tag. Wenn es geht, ein anderes Workout wählen oder den Termin verlegen.`)
  }
  return out
}

export type SlotStatus = 'open' | 'done' | 'skipped' | 'missed'

/** Stand eines Termins, abgeleitet aus Trainings und Absagen: nichts davon wird doppelt gespeichert. */
/**
 * Rang jedes Termins unter den Terminen derselben Art am selben Tag (0 = der erste). Damit lassen sich zwei Trainings
 * an einem Tag auseinanderhalten: das erste Training des Tages erledigt den ersten Termin, das zweite den zweiten.
 */
export function dayRanks(slots: { id: string; start: Date | string; sport?: string }[]): Map<string, number> {
  const sorted = slots.map((s) => ({ id: s.id, start: new Date(s.start), sport: s.sport ?? '' })).sort((a, b) => a.start.getTime() - b.start.getTime())
  const seen = new Map<string, number>()
  const ranks = new Map<string, number>()
  for (const s of sorted) {
    const key = `${dayKey(s.start)}|${s.sport}`
    const rank = seen.get(key) ?? 0
    ranks.set(s.id, rank)
    seen.set(key, rank + 1)
  }
  return ranks
}

export function slotStatus(
  /** `rank`: der wievielte Termin dieser Art am Tag (aus `dayRanks`); fehlt: der erste */
  slot: { id: string; start: Date; sport?: string; rank?: number },
  sessions: Pick<Session, 'startedAt' | 'sport' | 'activity'>[],
  skips: Pick<SkipEvent, 'date' | 'slotId'>[],
  now: Date,
): SlotStatus {
  const day = dayKey(slot.start)
  // ein Kurs-Termin ist durch eine Einheit derselben Sportart erledigt, ein Trainingstermin durch ein Krafttraining
  const counts = (s: Pick<Session, 'sport' | 'activity'>) => (slot.sport ? s.sport === slot.sport : !s.activity)
  if (sessions.filter((s) => counts(s) && dayKey(new Date(s.startedAt)) === day).length > (slot.rank ?? 0)) return 'done'
  if (skips.some((s) => s.slotId === slot.id || (!s.slotId && dayKey(new Date(s.date)) === day))) return 'skipped'
  if (slot.start < startOfDay(now)) return 'missed'
  return 'open'
}
