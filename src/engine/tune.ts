import { exerciseActive, profileOf } from '../sports/profile.ts'
import type { Exercise, Location, MuscleId, Settings, TemplateExercise, VolumeTarget, WorkoutTemplate } from '../types.ts'
import { estimateMinutes } from './duration.ts'
import { withGear } from './gear.ts'
import { suggestable } from './mute.ts'
import { sameMove } from './similar.ts'
import { LEG_MUSCLES } from './recovery.ts'
import { isLegTarget } from './score.ts'
import { groupWeight } from './volume.ts'

/** Mehr Sätze je Übung setzt die Feinabstimmung nicht an. */
export const MAX_SETS = 4
/** So viele Sätze bekommt eine Übung, die die Feinabstimmung neu anhängt, höchstens. */
const NEW_EXERCISE_SETS = 2
const MAX_STEPS = 60

/** Ein geplantes Workout der Woche, so wie der Planer es gewählt hat. */
export interface TuneItem {
  id: string
  location: Location
  maxMinutes: number
  template: WorkoutTemplate
  /** Muskeln, die an diesem Termin noch nicht erholt sind: sie bekommen nichts dazu */
  blocked: MuscleId[]
  /** selbst gewähltes Workout: nur Sätze nachlegen, keine neue Übung anhängen */
  setsOnly?: boolean
}

export interface TuneInput {
  items: TuneItem[]
  /** schon geloggte Sätze der Woche je Zielgruppe, ohne die geplanten Workouts */
  logged: Record<string, number>
  targets: VolumeTarget[]
  exercises: Map<string, Exercise>
  settings: Pick<Settings, 'durationFactor' | 'profile' | 'homeGear' | 'mySkills' | 'skillStages' | 'exerciseMutes'>
  /** für abgewählte Übungen mit Pause; fehlt: jetzt */
  now?: Date
}

interface Change {
  apply: (list: TemplateExercise[]) => TemplateExercise[]
  item: TuneItem
  /** je kleiner, desto besser */
  cost: number
}

type Region = 'beine' | 'oben' | 'rumpf'

function regionOf(muscle: MuscleId): Region {
  if (muscle === 'core') return 'rumpf'
  return LEG_MUSCLES.includes(muscle) || muscle === 'waden' ? 'beine' : 'oben'
}

function plural(sets: number): string {
  return sets === 1 ? '1 Satz' : `${sets} Sätze`
}

/**
 * Feinabstimmung der Woche: Der Planer wählt nur fertige Workouts, und die treffen die Ziele selten gleichmäßig.
 * Hier bekommt immer die Gruppe, die im Verhältnis zu ihrem Ziel am weitesten zurückliegt, einen Satz dazu:
 * zuerst bei einer Übung, die schon im Plan steht, sonst als neue Übung am Ende eines Workouts. Eine neue Übung kommt nur
 * in ein Workout, das den Körperbereich schon trainiert: keine Bein-Übung ins Oberkörper-Workout und umgekehrt.
 * Grenzen: höchstens `MAX_SETS` Sätze je Übung, kein Workout länger als sein Termin, keine Gruppe über ihre Obergrenze,
 * nichts für Muskeln, die am Termin noch nicht erholt sind. Sätze werden nie gestrichen.
 * Liefert je Termin das geänderte Workout mit `tuned` (was geändert wurde); unveränderte Termine fehlen.
 */
export function tuneWeek(input: TuneInput): Map<string, WorkoutTemplate> {
  const { targets, exercises, settings } = input
  const factor = settings.durationFactor
  const lists = new Map(input.items.map((i) => [i.id, i.template.exercises]))
  const hasGym = input.items.some((i) => i.location === 'gym')
  const profile = profileOf(settings)
  const now = input.now ?? new Date()
  // neu angehängt wird nur, was die App vorschlagen darf (nicht abgewählt, keine unerreichte Skill-Stufe)
  const pool = withGear([...exercises.values()], settings.homeGear).filter((ex) => exerciseActive(ex, profile) && suggestable(ex, settings, now))

  const volume = (): Record<string, number> => {
    const groups: Record<string, number> = {}
    for (const t of targets) groups[t.id] = input.logged[t.id] ?? 0
    for (const list of lists.values()) {
      for (const te of list) {
        const ex = exercises.get(te.exerciseId)
        if (!ex) continue
        for (const t of targets) groups[t.id] += te.sets * groupWeight(ex, t.muscles)
      }
    }
    return groups
  }

  /** Würden `sets` Sätze dieser Übung eine Gruppe über ihre Obergrenze schieben? Dazu: wie viel davon ins schon Volle geht. */
  const sideEffects = (ex: Exercise, sets: number, groups: Record<string, number>): { over: boolean; waste: number } => {
    let waste = 0
    for (const t of targets) {
      const w = groupWeight(ex, t.muscles) * sets
      if (w <= 0) continue
      if (groups[t.id] + w > t.targetMax) return { over: true, waste }
      waste += Math.max(0, groups[t.id] + w - t.targetMin)
    }
    return { over: false, waste }
  }

  const fits = (item: TuneItem, list: TemplateExercise[]) => estimateMinutes({ exercises: list }, exercises, factor) <= item.maxMinutes
  const free = (item: TuneItem) => item.maxMinutes - estimateMinutes({ exercises: lists.get(item.id)! }, exercises, factor)

  function addSet(target: VolumeTarget, groups: Record<string, number>): Change | undefined {
    let best: Change | undefined
    for (const item of input.items) {
      const list = lists.get(item.id)!
      list.forEach((te, index) => {
        const ex = exercises.get(te.exerciseId)
        if (!ex || te.sets >= MAX_SETS || groupWeight(ex, target.muscles) < 1) return
        if (ex.primaryMuscles.some((m) => item.blocked.includes(m))) return
        const effects = sideEffects(ex, 1, groups)
        if (effects.over) return
        const apply = (l: TemplateExercise[]) => l.map((e, i) => (i === index ? { ...e, sets: e.sets + 1 } : e))
        if (!fits(item, apply(list))) return
        // erst die Übung mit den wenigsten Sätzen, dann die mit dem wenigsten Nebenvolumen, dann der Termin mit der meisten Luft
        const cost = te.sets * 100 + effects.waste * 10 - free(item) / 10
        if (!best || cost < best.cost) best = { apply, item, cost }
      })
    }
    return best
  }

  function addExercise(target: VolumeTarget, groups: Record<string, number>): Change | undefined {
    const sets = Math.max(1, Math.min(NEW_EXERCISE_SETS, Math.ceil(target.targetMin - groups[target.id])))
    let best: Change | undefined
    for (const item of input.items) {
      // Beine zu Hause baut der Planer nicht auf, solange die Woche einen Gym-Termin hat
      if (item.setsOnly || (isLegTarget(target) && item.location === 'home' && hasGym)) continue
      const list = lists.get(item.id)!
      const regions = new Set(list.flatMap((te) => exercises.get(te.exerciseId)?.primaryMuscles ?? []).map(regionOf))
      const present = new Set(list.map((te) => te.exerciseId))
      const inList = list.flatMap((te) => exercises.get(te.exerciseId) ?? [])
      for (const ex of pool) {
        if (present.has(ex.id) || !ex.locations.includes(item.location) || groupWeight(ex, target.muscles) < 1) continue
        // Rumpf passt überall dazu, alles andere nur in ein Workout desselben Körperbereichs
        if (ex.primaryMuscles.some((m) => regionOf(m) !== 'rumpf' && !regions.has(regionOf(m)))) continue
        if (ex.primaryMuscles.some((m) => item.blocked.includes(m))) continue
        // keine zweite Fassung derselben Bewegung (zwei Dips-Arten hintereinander)
        if (inList.some((other) => sameMove(ex, other))) continue
        const effects = sideEffects(ex, sets, groups)
        if (effects.over) continue
        const apply = (l: TemplateExercise[]) => [...l, { exerciseId: ex.id, sets, repMin: ex.repMin, repMax: ex.repMax }]
        if (!fits(item, apply(list))) continue
        const cost = effects.waste * 10 + (ex.isStaple ? 0 : 3) + (ex.type === 'isolation' ? 0 : 2) - free(item) / 10
        if (!best || cost < best.cost) best = { apply, item, cost }
      }
    }
    return best
  }

  const stuck = new Set<string>()
  for (let step = 0; step < MAX_STEPS; step++) {
    const groups = volume()
    const behind = targets
      .filter((t) => t.targetMin > 0 && groups[t.id] < t.targetMin && !stuck.has(t.id))
      .sort((a, b) => groups[a.id] / a.targetMin - groups[b.id] / b.targetMin || b.targetMin - groups[b.id] - (a.targetMin - groups[a.id]))
    if (behind.length === 0) break
    const target = behind[0]
    const change = addSet(target, groups) ?? addExercise(target, groups)
    if (!change) {
      stuck.add(target.id)
      continue
    }
    lists.set(change.item.id, change.apply(lists.get(change.item.id)!))
  }

  const result = new Map<string, WorkoutTemplate>()
  for (const item of input.items) {
    const before = item.template.exercises
    const after = lists.get(item.id)!
    if (after === before) continue
    const tuned: string[] = []
    after.forEach((te, i) => {
      const name = exercises.get(te.exerciseId)?.name ?? te.exerciseId
      const old = before[i]
      if (!old) tuned.push(`dazu ${name} (${plural(te.sets)})`)
      else if (old.sets !== te.sets) tuned.push(`${name} ${te.sets} statt ${plural(old.sets)}`)
    })
    result.set(item.id, { ...item.template, exercises: after, tuned })
  }
  return result
}
