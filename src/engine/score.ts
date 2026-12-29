import type { Exercise, Location, MuscleId, Settings, VolumeTarget, WorkoutTemplate } from '../types.ts'
import { estimateMinutes } from './duration.ts'
import { LEG_MUSCLES, blockedMuscles, type Blocked, type MuscleBlock } from './recovery.ts'
import { daypartOf, isoWeekday } from './time.ts'
import { deficit, groupWeight, type VolumeCount } from './volume.ts'

/** Gewichte der Bewertung an einer Stelle, damit sie sich gemeinsam abstimmen lassen. */
export const W = {
  /** Beine zählen an Gym-Terminen mehr, weil sie zu Hause kaum ausreichend belastbar sind */
  legsAtGym: 1.5,
  /** Beine zu Hause, wenn überhaupt erlaubt: nur halten, nicht aufbauen */
  legsAtHome: 0.5,
  /** Abzug je Satz, der eine Gruppe über die Obergrenze ihres Wochenziels schiebt, solange andere Gruppen noch unter Ziel sind */
  overshoot: 1,
  /** Abzug je Satz einer Übung, deren Hauptmuskel noch nicht erholt ist */
  blockedSet: 1.5,
  standard: 1,
  preferredSlot: 3,
  /** am eigenen Termin zählt das gedeckte Defizit einer Standard-Vorlage zusätzlich mehr */
  preferredSlotFactor: 1.25,
  staple: 0.25,
  gern: 1,
  selten: -1.5,
  generated: -3,
  /** Abzug je gestrichener Übung bei gekürzten Vorlagen */
  trimmed: -0.5,
  /** dieselbe Vorlage wie beim letzten bzw. vorletzten Training */
  repeatLast: -2,
  repeatSecondLast: -1,
}

/** Stand, gegen den ein Workout bewertet wird. Der Planer schreibt ihn Termin für Termin fort. */
export interface PlanState {
  /** Sätze im 7-Tage-Fenster */
  volume: VolumeCount
  /** letzte harte Belastung je Muskel */
  loads: Map<MuscleId, Date>
  /** Erholungszeiten aus Sport-Einheiten und Muskelkater */
  blocks?: MuscleBlock[]
  targets: VolumeTarget[]
  settings: Pick<Settings, 'legRecoveryHours' | 'upperRecoveryHours' | 'durationFactor' | 'profile' | 'homeGear' | 'mySkills' | 'skillStages' | 'exerciseMutes'>
  exercises: Map<string, Exercise>
}

export interface Candidate {
  template: WorkoutTemplate
  /** Namen der Übungen, die gestrichen wurden, damit es in die Zeit passt */
  trimmed: string[]
}

export interface ScoreContext {
  at: Date
  location: Location
  /** Beine zu Hause nur, wenn sie sonst zu kurz kommen */
  legsHomeAllowed: boolean
  /** Vorlagen der letzten Trainings, neueste zuerst */
  lastTemplateIds: (string | undefined)[]
  /**
   * Wann gilt der bevorzugte Termin einer Standard-Vorlage als getroffen? Der Wochenplaner prüft
   * Wochentag und Tageszeit. Die spontane Empfehlung nur den Wochentag: wer mittwochs abends statt
   * morgens ins Gym geht, soll trotzdem sein Mittwochs-Workout bekommen.
   */
  slotMatch?: 'exact' | 'weekday'
  /** Woche auf die Ziele optimieren: Standardplan, Vorlieben, fester Wochentag und Wiederholung zählen nicht, zusammengestellte Workouts sind gleichberechtigt */
  goalsOnly?: boolean
}

export interface Gain {
  target: VolumeTarget
  /** Sätze, die auf ein offenes Defizit einzahlen */
  sets: number
  weighted: number
}

export interface Scored extends Candidate {
  score: number
  minutes: number
  /** nach gewichtetem Beitrag sortiert, größter zuerst */
  gains: Gain[]
  /** Sätze je Zielgruppe, die das Workout insgesamt bringt (auch über das Ziel hinaus) */
  added: Record<string, number>
  /** noch nicht erholte Hauptmuskeln, die das Workout belasten würde */
  blocked: Blocked[]
}

export function isLegTarget(target: VolumeTarget): boolean {
  return target.muscles.some((m) => m !== 'adduktoren' && LEG_MUSCLES.includes(m))
}

export function scoreCandidate(candidate: Candidate, state: PlanState, ctx: ScoreContext): Scored {
  const { template } = candidate
  const added: Record<string, number> = {}
  const usable: Record<string, number> = {}
  for (const t of state.targets) {
    added[t.id] = 0
    usable[t.id] = 0
  }
  const blockedByMuscle = new Map<MuscleId, Blocked>()
  let blockedSets = 0
  let staples = 0

  for (const te of template.exercises) {
    const ex = state.exercises.get(te.exerciseId)
    if (!ex) continue
    if (ex.isStaple) staples++
    const blocked = blockedMuscles(ex, state.loads, state.settings, ctx.at, state.blocks)
    for (const b of blocked) blockedByMuscle.set(b.muscle, b)
    if (blocked.length > 0) blockedSets += te.sets
    for (const t of state.targets) {
      const sets = te.sets * groupWeight(ex, t.muscles)
      added[t.id] += sets
      if (blocked.length === 0) usable[t.id] += sets
    }
  }

  const gains: Gain[] = []
  let score = 0
  for (const t of state.targets) {
    const open = deficit(state.volume.groups[t.id] ?? 0, t)
    const sets = Math.min(open, usable[t.id])
    if (sets <= 0) continue
    // Je größer das Defizit im Verhältnis zum Ziel, desto mehr zählt jeder Satz.
    let factor = 1 + open / Math.max(1, t.targetMin)
    if (isLegTarget(t)) {
      if (ctx.location === 'gym') factor *= W.legsAtGym
      else factor *= ctx.legsHomeAllowed ? W.legsAtHome : 0
    }
    const weighted = sets * factor
    if (weighted <= 0) continue
    gains.push({ target: t, sets, weighted })
    score += weighted
  }
  gains.sort((a, b) => b.weighted - a.weighted)
  const covered = score

  // Mehr vom schon Vollen kostet: sonst gewinnt ein Workout, das Bizeps deckt und nebenbei den Rücken weit übers Ziel schiebt.
  for (const t of state.targets) {
    const have = state.volume.groups[t.id] ?? 0
    const over = Math.max(0, have + added[t.id] - t.targetMax) - Math.max(0, have - t.targetMax)
    score -= over * W.overshoot
  }

  score -= blockedSets * W.blockedSet
  score += staples * W.staple
  score += candidate.trimmed.length * W.trimmed
  if (ctx.goalsOnly) {
    return { ...candidate, score, minutes: estimateMinutes(template, state.exercises, state.settings.durationFactor), gains, added, blocked: [...blockedByMuscle.values()] }
  }
  if (template.isStandard) score += W.standard
  if (template.source === 'generated') score += W.generated
  if (template.preference === 'gern') score += W.gern
  if (template.preference === 'selten') score += W.selten
  if (
    template.preferredSlot &&
    template.preferredSlot.weekday === isoWeekday(ctx.at) &&
    (ctx.slotMatch === 'weekday' || template.preferredSlot.daypart === daypartOf(ctx.at))
  ) {
    // Der Standardplan ist der bevorzugte Weg: am eigenen Termin gewinnt er auch gegen breitere Vorlagen.
    score += covered * (W.preferredSlotFactor - 1) + W.preferredSlot
  }
  if (template.source !== 'generated') {
    if (ctx.lastTemplateIds[0] === template.id) score += W.repeatLast
    else if (ctx.lastTemplateIds[1] === template.id) score += W.repeatSecondLast
  }

  return {
    ...candidate,
    score,
    minutes: estimateMinutes(template, state.exercises, state.settings.durationFactor),
    gains,
    added,
    blocked: [...blockedByMuscle.values()],
  }
}
