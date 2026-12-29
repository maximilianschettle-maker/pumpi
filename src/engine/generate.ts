import type { Exercise, Location, MuscleId, TemplateExercise, WorkoutTemplate } from '../types.ts'
import { exerciseActive, profileOf } from '../sports/profile.ts'
import { withGear } from './gear.ts'
import { blockedMuscles } from './recovery.ts'
import { sameMove } from './similar.ts'
import { W, isLegTarget, type PlanState } from './score.ts'
import { deficit, groupWeight } from './volume.ts'

export const GENERATED_ID = 'generated'
const SETS = 2
const MAX_EXERCISES = 8

// Reihenfolge im Workout: große Muskeln vor kleinen
export const MUSCLE_ORDER: MuscleId[] = [
  'quads',
  'hamstrings',
  'glutes',
  'ruecken_lat',
  'ruecken_oben',
  'brust',
  'schulter_vorne',
  'schulter_seite',
  'schulter_hinten',
  'bizeps',
  'trizeps',
  'waden',
  'unterer_ruecken',
  'adduktoren',
  'unterarme',
  'core',
]

type Area = 'beine' | 'ruecken' | 'brust' | 'schultern' | 'arme' | 'core'

const AREA: Record<MuscleId, Area> = {
  quads: 'beine',
  hamstrings: 'beine',
  glutes: 'beine',
  waden: 'beine',
  adduktoren: 'beine',
  hueftbeuger: 'beine',
  ruecken_lat: 'ruecken',
  ruecken_oben: 'ruecken',
  unterer_ruecken: 'ruecken',
  brust: 'brust',
  schulter_vorne: 'schultern',
  schulter_seite: 'schultern',
  schulter_hinten: 'schultern',
  bizeps: 'arme',
  trizeps: 'arme',
  unterarme: 'arme',
  core: 'core',
}
const AREA_PLAIN: Record<Area, string> = { beine: 'Beine', ruecken: 'Rücken', brust: 'Brust', schultern: 'Schultern', arme: 'Arme', core: 'Core' }
const AREA_NAME: Record<Area, string> = {
  beine: 'Leg Day',
  ruecken: 'Breites Kreuz',
  brust: 'Brustpanzer',
  schultern: 'Schulterfeuer',
  arme: 'Armschmiede',
  core: 'Stahlmitte',
}
// Schlüssel: beide Bereiche in der Reihenfolge von AREA_ORDER
const PAIR_NAME: Record<string, string> = {
  'beine+core': 'Fundament',
  'ruecken+brust': 'Brust & Kreuz',
  'ruecken+schultern': 'V-Form',
  'ruecken+arme': 'Klimmzug-Kraft',
  'brust+schultern': 'Breite Front',
  'brust+arme': 'Strandfigur',
  'schultern+arme': 'Ärmelsprenger',
}
const AREA_ORDER: Area[] = ['beine', 'ruecken', 'brust', 'schultern', 'arme', 'core']
const PUSH: MuscleId[] = ['brust', 'schulter_vorne', 'schulter_seite', 'trizeps']
const PULL: MuscleId[] = ['ruecken_lat', 'ruecken_oben', 'schulter_hinten', 'bizeps', 'unterarme']

/**
 * Name eines zusammengestellten Workouts aus seinen Übungen. Gezählt werden nur die Hauptmuskeln,
 * jede Übung zählt gleich viel:
 * 1. ein Bereich mit mindestens 60 % → eigener Name, z. B. „Breites Kreuz" für Rücken
 * 2. zwei Bereiche mit zusammen mindestens 75 % → Paarname, z. B. „V-Form" für Rücken und Schultern,
 *    ohne eigenen Paarnamen „Beine & Brust" (größerer zuerst)
 * 3. Beine und Oberkörper je mindestens 25 % → „Leg Day + Pull", „Leg Day + Push" oder „Rundumschlag"
 * 4. kaum Beine → „Pull Day", „Push Day" oder „T-Shirt-Füller"
 * 5. sonst „Rundumschlag"
 */
export function workoutName(exercises: Pick<Exercise, 'primaryMuscles'>[]): string {
  const area: Record<Area, number> = { beine: 0, ruecken: 0, brust: 0, schultern: 0, arme: 0, core: 0 }
  let push = 0
  let pull = 0
  let total = 0
  for (const ex of exercises) {
    const share = 1 / Math.max(1, ex.primaryMuscles.length)
    for (const m of ex.primaryMuscles) {
      area[AREA[m]] += share
      total += share
      if (PUSH.includes(m)) push += share
      else if (PULL.includes(m)) pull += share
    }
  }
  if (total <= 0) return 'Rundumschlag'

  const ranked = AREA_ORDER.filter((a) => area[a] > 0).sort((a, b) => area[b] - area[a])
  const [first, second] = ranked
  if (area[first] / total >= 0.6) return AREA_NAME[first]
  if (second && (area[first] + area[second]) / total >= 0.75) {
    const key = [first, second].sort((a, b) => AREA_ORDER.indexOf(a) - AREA_ORDER.indexOf(b)).join('+')
    return PAIR_NAME[key] ?? `${AREA_PLAIN[first]} & ${AREA_PLAIN[second]}`
  }

  const upper = push + pull
  const direction = upper > 0 && pull / upper >= 0.75 ? 'Pull' : upper > 0 && push / upper >= 0.75 ? 'Push' : undefined
  if (area.beine / total >= 0.25 && upper / total >= 0.25) return direction ? `Leg Day + ${direction}` : 'Rundumschlag'
  if (area.beine / total < 0.15) return direction ? `${direction} Day` : 'T-Shirt-Füller'
  return 'Rundumschlag'
}

/**
 * Stellt ein Workout aus dem Übungspool zusammen: nimmt immer die Übung, die pro Minute am meisten
 * offenes Defizit deckt (Stammübungen leicht bevorzugt), bis die Zeit voll ist oder nichts mehr fehlt.
 * Liefert `null`, wenn nichts Sinnvolles zusammenkommt.
 */
export function generateWorkout(
  state: PlanState,
  ctx: { at: Date; location: Location; maxMinutes: number; legsHomeAllowed: boolean },
): WorkoutTemplate | null {
  const factor = state.settings.durationFactor
  const open: Record<string, number> = {}
  for (const t of state.targets) open[t.id] = deficit(state.volume.groups[t.id] ?? 0, t)

  const profile = profileOf(state.settings)
  const pool = withGear([...state.exercises.values()], state.settings.homeGear).filter(
    (ex) => exerciseActive(ex, profile) && ex.locations.includes(ctx.location) && blockedMuscles(ex, state.loads, state.settings, ctx.at, state.blocks).length === 0,
  )
  const picked: Exercise[] = []
  let minutes = 0

  const value = (ex: Exercise): number => {
    let v = 0
    for (const t of state.targets) {
      const sets = Math.min(open[t.id], SETS * groupWeight(ex, t.muscles))
      if (sets <= 0) continue
      let f = 1 + open[t.id] / Math.max(1, t.targetMin)
      if (isLegTarget(t)) f *= ctx.location === 'gym' ? W.legsAtGym : ctx.legsHomeAllowed ? W.legsAtHome : 0
      v += sets * f
    }
    return ex.isStaple ? v * 1.2 : v
  }

  while (picked.length < MAX_EXERCISES) {
    let best: Exercise | undefined
    let bestRate = 0
    let bestValue = 0
    for (const ex of pool) {
      // keine Übung doppelt und keine zweite Fassung derselben Bewegung
      if (picked.includes(ex) || picked.some((p) => sameMove(ex, p))) continue
      const cost = SETS * ex.minutesPerSet * factor
      if (minutes + cost > ctx.maxMinutes) continue
      const v = value(ex)
      const rate = v / cost
      if (rate > bestRate) {
        best = ex
        bestRate = rate
        bestValue = v
      }
    }
    // weniger als ein halber gewichteter Satz Nutzen: aufhören
    if (!best || bestValue < 1) break
    picked.push(best)
    minutes += SETS * best.minutesPerSet * factor
    for (const t of state.targets) open[t.id] = Math.max(0, open[t.id] - SETS * groupWeight(best, t.muscles))
  }

  if (picked.length < 2) return null

  const order = (ex: Exercise) => (ex.type === 'compound' ? 0 : 100) + MUSCLE_ORDER.indexOf(ex.primaryMuscles[0])
  const exercises: TemplateExercise[] = picked
    .sort((a, b) => order(a) - order(b))
    .map((ex) => ({ exerciseId: ex.id, sets: SETS, repMin: ex.repMin, repMax: ex.repMax }))

  return {
    id: GENERATED_ID,
    name: workoutName(picked),
    location: ctx.location,
    isStandard: false,
    preference: 'neutral',
    source: 'generated',
    exercises,
  }
}
