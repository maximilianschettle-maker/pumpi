import type { Exercise, Settings, TemplateExercise, VolumeTarget, WorkoutTemplate } from '../types.ts'
import { estimateMinutes } from './duration.ts'
import { MAX_SETS, tuneWeek } from './tune.ts'
import { groupWeight, templateVolume } from './volume.ts'

/** Ein Workout mit der Zeit, die sein Termin hergibt (falls es einen hat). */
export interface ShapeItem {
  template: WorkoutTemplate
  /** Minuten des Termins. Keine Grenze: wird das Workout länger, steht das im Ergebnis unter `minutes`. */
  slotMinutes?: number
}

/** Dauer eines Workouts vor und nach den Reglern. */
export interface ShapeMinutes {
  templateId: string
  name: string
  before: number
  after: number
  slot?: number
}

export interface ShapeInput {
  items: ShapeItem[]
  /** gewünschte Wochensätze je Zielgruppe; nur die Gruppen, deren Regler bewegt wurde */
  desired: Record<string, number>
  targets: VolumeTarget[]
  exercises: Map<string, Exercise>
  settings: Pick<Settings, 'durationFactor' | 'profile' | 'homeGear' | 'mySkills' | 'skillStages' | 'exerciseMutes'>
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
  /** geschätzte Dauer je Workout, vorher und nachher */
  minutes: ShapeMinutes[]
}

/** Eine Gruppe, die selbst gesenkt oder passend gestellt wurde, darf nebenbei höchstens so viel über ihrem Wunsch landen. */
const SIDE_ROOM = 1
/** Luft für die Feinabstimmung: die Zeit begrenzt die Regler nicht, sie wird nur gemeldet. */
const NO_LIMIT = 1000
/** Mit ganzen Sätzen bei Hauptmuskel-Übungen kommt der Plan bis auf einen halben Satz heran; den Rest gleicht Schritt 3 aus. */
const CLOSE = 0.5
const MAX_STEPS = 80
/** Regler gehen in halben Sätzen: ein Nebenmuskel zählt einen halben Satz. */
const HALF = 0.5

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
 * Formt Workouts nach den Reglern: den ganzen Standardplan oder ein einzelnes Workout. Für jede bewegte Gruppe
 * gilt der Regler als gewünschte Zahl an Sätzen über alle übergebenen Workouts:
 * - weniger: Sätze fallen weg, zuerst dort, wo es andere Gruppen am wenigsten trifft, dann bei Isolationsübungen
 *   und Übungen mit vielen Sätzen; hat eine Übung nur noch einen Satz, entfällt sie (ein Workout behält
 *   mindestens zwei Übungen). Nichts wird gestrichen, was eine andere bewegte Gruppe unter ihren Wunsch drückt.
 * - mehr: wie die Feinabstimmung der Woche (`tuneWeek`): erst ein Satz mehr bei einer Übung, die schon drin
 *   steht (höchstens 4 je Übung), sonst eine neue Übung in einem Workout desselben Körperbereichs.
 * - halbe Sätze: bleibt genau ein halber Satz offen, legt eine Übung einen Satz zu oder ab, bei der die Gruppe Nebenmuskel ist.
 * Die Zeit des Termins ist keine Grenze: der Regler gilt. Wie lang jedes Workout wird, steht in `minutes`.
 * Gruppen, deren Regler nicht bewegt wurde, werden geschont, können sich aber mitbewegen, wenn es nicht anders geht.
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
  const minutesOf = (list: TemplateExercise[]) => estimateMinutes({ exercises: list }, exercises, settings.durationFactor)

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
        // drückt es eine andere Gruppe unter ihre Untergrenze? Bei einer bewegten Gruppe nie, sonst nur als letzter Ausweg
        const hurt = targets.filter((t) => t.id !== target.id && groupWeight(ex, t.muscles) > 0 && groups[t.id] - groupWeight(ex, t.muscles) < floor(t) - 0.001)
        if (hurt.some(touched)) return
        const next = drop ? list.filter((_, i) => i !== index) : list.map((e, i) => (i === index ? { ...e, sets: e.sets - 1 } : e))
        // Nebenwirkung auf andere Gruppen zählt am meisten, dann Isolation vor Grundübung, Zusatz- vor Stammübung, viele Sätze zuerst
        const side = targets.reduce((sum, t) => sum + (t.id === target.id ? 0 : groupWeight(ex, t.muscles)), 0)
        const cost = hurt.length * 200 + side * 20 + (ex.type === 'isolation' ? 0 : 6) + (ex.isStaple ? 3 : 0) + (drop ? 4 : 0) - te.sets
        if (!best || cost < best.cost) best = { id: item.template.id, list: next, cost }
      })
    }
    if (!best) {
      stuck.add(target.id)
      continue
    }
    lists.set(best.id, best.list)
  }

  // 2. Mehr: über die Feinabstimmung, mit den Reglern als Ziel. Erst schonend (andere Gruppen steigen um höchstens
  // einen Satz), und nur wenn der Wunsch so nicht aufgeht, ohne diese Schranke für nicht bewegte Gruppen.
  for (const strict of [true, false]) {
    const lowered = volume()
    const raise = targets.filter((t) => touched(t) && input.desired[t.id] - lowered[t.id] > CLOSE)
    if (raise.length === 0) break
    const wanted: VolumeTarget[] = targets.map((t) =>
      raise.includes(t)
        ? { ...t, targetMin: input.desired[t.id], targetMax: Math.max(input.desired[t.id], lowered[t.id]) + CLOSE, minimum: 0 }
        : // alle anderen gelten als versorgt: jeder Satz, der bei ihnen landet, zählt als Nebenwirkung und wird gemieden
          {
            ...t,
            targetMin: lowered[t.id],
            minimum: 0,
            targetMax: touched(t) ? Math.max(input.desired[t.id], lowered[t.id]) + SIDE_ROOM : strict ? Math.max(lowered[t.id], before[t.id]) + SIDE_ROOM : Infinity,
          },
    )
    const tuned = tuneWeek({
      items: input.items.map((i) => ({
        id: i.template.id,
        location: i.template.location,
        // keine Zeitgrenze; Workouts mit Luft im Termin werden trotzdem zuerst aufgefüllt
        maxMinutes: (i.slotMinutes ?? minutesOf(lists.get(i.template.id)!)) + NO_LIMIT,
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

  // 3. Halbe Sätze: Fehlt genau ein halber Satz oder ist einer zu viel, hilft nur eine Übung, bei der die Gruppe
  // Nebenmuskel ist (zählt 0,5). Genommen wird die mit der kleinsten Nebenwirkung; ihr Hauptmuskel bewegt sich um einen Satz mit.
  const halfStuck = new Set<string>()
  for (let step = 0; step < MAX_STEPS; step++) {
    const groups = volume()
    const gap = (t: VolumeTarget) => input.desired[t.id] - groups[t.id]
    const target = targets.find((t) => touched(t) && !halfStuck.has(t.id) && Math.abs(gap(t)) > HALF - 0.01 && Math.abs(gap(t)) < 1 - 0.01)
    if (!target) break
    const dir = gap(target) > 0 ? 1 : -1
    let best: { id: string; list: TemplateExercise[]; cost: number } | undefined
    for (const item of input.items) {
      const list = lists.get(item.template.id)!
      list.forEach((te, index) => {
        const ex = exercises.get(te.exerciseId)
        const w = ex ? groupWeight(ex, target.muscles) : 0
        if (!ex || w <= 0 || w >= 1) return
        if (dir > 0 ? te.sets >= MAX_SETS : te.sets <= 1) return
        let cost = 0
        for (const t of targets) {
          const other = t.id === target.id ? 0 : groupWeight(ex, t.muscles)
          if (other <= 0) continue
          const next = groups[t.id] + dir * other
          // eine andere bewegte Gruppe darf sich ihrem Wunsch nur nähern
          if (touched(t) && Math.abs(input.desired[t.id] - next) > Math.abs(input.desired[t.id] - groups[t.id]) + 0.001) return
          cost += other * 20
          if (!touched(t) && (dir > 0 ? next > Math.max(t.targetMax, before[t.id]) : next < floor(t) - 0.001)) cost += 50
        }
        if (!best || cost < best.cost) best = { id: item.template.id, list: list.map((e, i) => (i === index ? { ...e, sets: e.sets + dir } : e)), cost }
      })
    }
    if (!best) {
      halfStuck.add(target.id)
      continue
    }
    lists.set(best.id, best.list)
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
    .filter((t) => touched(t) && Math.abs(after[t.id] - input.desired[t.id]) > HALF - 0.01)
    .map((target) => ({ target, wanted: input.desired[target.id], got: after[target.id] }))
  const minutes = input.items.map((i) => ({
    templateId: i.template.id,
    name: i.template.name,
    before: minutesOf(i.template.exercises),
    after: minutesOf(lists.get(i.template.id)!),
    slot: i.slotMinutes,
  }))
  return { lists: changed, changes, before, after, unmet, minutes }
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
