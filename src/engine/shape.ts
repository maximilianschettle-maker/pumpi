import type { Exercise, Settings, TemplateExercise, VolumeTarget, WorkoutTemplate } from '../types.ts'
import { estimateMinutes } from './duration.ts'
import { tuneWeek } from './tune.ts'
import { groupWeight, templateVolume } from './volume.ts'

/** Ein Workout des Standardplans mit der Zeit, die sein Termin höchstens hergibt. */
export interface ShapeItem {
  template: WorkoutTemplate
  maxMinutes: number
}

export interface ShapeInput {
  items: ShapeItem[]
  /** gewünschte Wochensätze je Zielgruppe; nur die Gruppen, deren Regler bewegt wurde */
  desired: Record<string, number>
  targets: VolumeTarget[]
  exercises: Map<string, Exercise>
  settings: Pick<Settings, 'durationFactor' | 'profile' | 'homeGear'>
}

export interface ShapeChange {
  templateId: string
  name: string
  lines: string[]
}

export interface ShapeResult {
  /** neue Übungslisten der geänderten Workouts */
  lists: Map<string, TemplateExercise[]>
  changes: ShapeChange[]
  /** Wochensätze je Gruppe vorher und nachher */
  before: Record<string, number>
  after: Record<string, number>
  /** Gruppen, deren Wunsch nicht ganz aufgeht */
  unmet: { target: VolumeTarget; wanted: number; got: number }[]
}

/** Eine Gruppe darf nebenbei so viel über ihrem bisherigen Stand landen, wenn eine andere hochgezogen wird. */
const SIDE_ROOM = 1
/** Ein Wunsch gilt als erreicht, wenn weniger als ein halber Satz fehlt oder zu viel ist. */
const CLOSE = 0.5
const MAX_STEPS = 80

const plural = (sets: number) => (sets === 1 ? '1 Satz' : `${sets} Sätze`)

/** Was sich an einem Workout geändert hat, in Worten. */
export function describeChange(before: TemplateExercise[], after: TemplateExercise[], exercises: Map<string, Exercise>): string[] {
  const name = (id: string) => exercises.get(id)?.name ?? id
  const old = new Map(before.map((te) => [te.exerciseId, te]))
  const now = new Set(after.map((te) => te.exerciseId))
  const lines: string[] = []
  for (const te of after) {
    const prev = old.get(te.exerciseId)
    if (!prev) lines.push(`Neu: ${name(te.exerciseId)} (${plural(te.sets)})`)
    else if (prev.sets !== te.sets) lines.push(`${name(te.exerciseId)}: ${te.sets} statt ${plural(prev.sets)}`)
  }
  for (const te of before) if (!now.has(te.exerciseId)) lines.push(`Entfällt: ${name(te.exerciseId)}`)
  return lines
}

/**
 * Formt den Standardplan nach den Reglern des Volumenplans. Für jede bewegte Gruppe gilt der Regler als
 * gewünschte Zahl an Wochensätzen:
 * - weniger: Sätze fallen weg, zuerst bei Isolationsübungen und Übungen mit vielen Sätzen; hat eine Übung nur
 *   noch einen Satz, entfällt sie (ein Workout behält mindestens zwei Übungen). Nichts wird gestrichen, was
 *   eine andere Gruppe unter ihren Wunsch bzw. ihr Ziel drücken würde.
 * - mehr: wie die Feinabstimmung der Woche (`tuneWeek`): erst ein Satz mehr bei einer Übung, die schon im Plan
 *   steht (höchstens 4 je Übung), sonst eine neue Übung in einem Workout desselben Körperbereichs, solange
 *   das Workout in seinen Termin passt.
 * Gruppen, deren Regler nicht bewegt wurde, behalten ihren Stand; nebenbei dürfen sie um höchstens einen Satz steigen.
 * Es wird nichts gespeichert: das Ergebnis ist ein Vorschlag.
 */
export function shapePlan(input: ShapeInput): ShapeResult {
  const { targets, exercises, settings } = input
  const lists = new Map(input.items.map((i) => [i.template.id, i.template.exercises]))
  const volume = (): Record<string, number> =>
    templateVolume(
      input.items.map((i) => ({ ...i.template, exercises: lists.get(i.template.id)! })),
      exercises,
      targets,
    ).groups
  const before = volume()
  const touched = (t: VolumeTarget) => input.desired[t.id] !== undefined
  // Untergrenze beim Streichen: der Wunsch, sonst der bisherige Stand (aber nie mehr als das Ziel der Gruppe verlangt)
  const floor = (t: VolumeTarget) => (touched(t) ? input.desired[t.id] : Math.min(before[t.id], t.targetMin))

  // 1. Weniger: Satz für Satz streichen
  const stuck = new Set<string>()
  for (let step = 0; step < MAX_STEPS; step++) {
    const groups = volume()
    const over = targets
      .filter((t) => touched(t) && groups[t.id] - input.desired[t.id] >= 1 && !stuck.has(t.id))
      .sort((a, b) => groups[b.id] - input.desired[b.id] - (groups[a.id] - input.desired[a.id]))
    if (over.length === 0) break
    const target = over[0]
    let best: { id: string; list: TemplateExercise[]; cost: number } | undefined
    for (const item of input.items) {
      const list = lists.get(item.template.id)!
      list.forEach((te, index) => {
        const ex = exercises.get(te.exerciseId)
        if (!ex || groupWeight(ex, target.muscles) < 1) return
        const drop = te.sets <= 1
        if (drop && list.length <= 2) return
        // darf keine andere Gruppe unter ihre Untergrenze drücken
        if (targets.some((t) => t.id !== target.id && groupWeight(ex, t.muscles) > 0 && groups[t.id] - groupWeight(ex, t.muscles) < floor(t) - 0.001)) return
        const next = drop ? list.filter((_, i) => i !== index) : list.map((e, i) => (i === index ? { ...e, sets: e.sets - 1 } : e))
        // Nebenwirkung auf andere Gruppen zählt am meisten, dann Isolation vor Grundübung, Zusatz- vor Stammübung, viele Sätze zuerst
        const side = targets.reduce((sum, t) => sum + (t.id === target.id ? 0 : groupWeight(ex, t.muscles)), 0)
        const cost = side * 20 + (ex.type === 'isolation' ? 0 : 6) + (ex.isStaple ? 3 : 0) + (drop ? 4 : 0) - te.sets
        if (!best || cost < best.cost) best = { id: item.template.id, list: next, cost }
      })
    }
    if (!best) {
      stuck.add(target.id)
      continue
    }
    lists.set(best.id, best.list)
  }

  // 2. Mehr: über die Feinabstimmung, mit den Reglern als Ziel
  const lowered = volume()
  const raise = targets.filter((t) => touched(t) && input.desired[t.id] - lowered[t.id] > CLOSE)
  if (raise.length > 0) {
    const wanted: VolumeTarget[] = targets.map((t) =>
      raise.includes(t)
        ? { ...t, targetMin: input.desired[t.id], targetMax: Math.max(input.desired[t.id], lowered[t.id]) + CLOSE, minimum: 0 }
        : { ...t, targetMin: 0, minimum: 0, targetMax: (touched(t) ? Math.max(input.desired[t.id], lowered[t.id]) : lowered[t.id]) + SIDE_ROOM },
    )
    const tuned = tuneWeek({
      items: input.items.map((i) => ({
        id: i.template.id,
        location: i.template.location,
        // ein Workout, das schon länger ist als sein Termin, darf so lang bleiben, aber nicht wachsen
        maxMinutes: Math.max(i.maxMinutes, estimateMinutes({ exercises: lists.get(i.template.id)! }, exercises, settings.durationFactor)),
        template: { ...i.template, exercises: lists.get(i.template.id)! },
        blocked: [],
      })),
      logged: {},
      targets: wanted,
      exercises,
      settings,
    })
    for (const [id, template] of tuned) lists.set(id, template.exercises)
  }

  const after = volume()
  const changes: ShapeChange[] = []
  const changed = new Map<string, TemplateExercise[]>()
  for (const item of input.items) {
    const list = lists.get(item.template.id)!
    if (list === item.template.exercises) continue
    const lines = describeChange(item.template.exercises, list, exercises)
    if (lines.length === 0) continue
    changed.set(item.template.id, list)
    changes.push({ templateId: item.template.id, name: item.template.name, lines })
  }
  const unmet = targets
    .filter((t) => touched(t) && Math.abs(after[t.id] - input.desired[t.id]) > CLOSE)
    .map((target) => ({ target, wanted: input.desired[target.id], got: after[target.id] }))
  return { lists: changed, changes, before, after, unmet }
}

/**
 * Das Ziel einer Gruppe nach dem Regler: der Wunsch wird zur Untergrenze des Ziels, die Spanne bleibt.
 * Das Minimum rückt mit, wenn der Wunsch darunter liegt. Ein Wunsch von 0 lässt das Ziel bei 1 (kein Ziel von 0 Sätzen).
 */
export function targetFor(target: VolumeTarget, wanted: number): VolumeTarget {
  const targetMin = Math.max(1, Math.round(wanted))
  const span = Math.max(0, target.targetMax - target.targetMin)
  return { ...target, goal: 'eigen', targetMin, targetMax: targetMin + span, minimum: Math.min(target.minimum, targetMin) }
}
