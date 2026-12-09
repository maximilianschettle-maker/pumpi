import type { Exercise, Location, MuscleId, TemplateExercise, VolumeTarget } from '../types.ts'
import { MUSCLE_ORDER } from './generate.ts'
import { similarExercises } from './similar.ts'
import { groupBySuperset } from './superset.ts'

export type FocusId = 'push' | 'pull' | 'beine' | 'oberkoerper' | 'ganzkoerper'

/** Schnellwahl im geführten Modus: welche Muskeln ein Workout abdecken soll. */
export const FOCUS: Record<FocusId, { label: string; muscles: MuscleId[] }> = {
  push: { label: 'Push', muscles: ['brust', 'schulter_seite', 'trizeps'] },
  pull: { label: 'Pull', muscles: ['ruecken_lat', 'ruecken_oben', 'schulter_hinten', 'bizeps'] },
  beine: { label: 'Beine', muscles: ['quads', 'hamstrings', 'glutes', 'waden'] },
  oberkoerper: { label: 'Oberkörper', muscles: ['brust', 'ruecken_lat', 'ruecken_oben', 'schulter_seite', 'bizeps', 'trizeps'] },
  ganzkoerper: { label: 'Ganzkörper', muscles: ['quads', 'hamstrings', 'brust', 'ruecken_lat', 'schulter_seite', 'core'] },
}

/** „Vorschlag": die Muskeln mit dem größten offenen Defizit, die gerade erholt sind. */
export function suggestMuscles(targets: VolumeTarget[], groups: Record<string, number>, blocked: Set<MuscleId>, max = 5): MuscleId[] {
  return targets
    .map((t) => ({ t, open: Math.max(0, t.targetMin - (groups[t.id] ?? 0)) / Math.max(1, t.targetMin) }))
    .filter(({ t, open }) => open > 0 && !t.muscles.some((m) => blocked.has(m)))
    .sort((a, b) => b.open - a.open)
    .slice(0, max)
    .flatMap(({ t }) => t.muscles)
}

const SETS = 2
const order = (ex: Exercise) => (ex.type === 'compound' ? 0 : 100) + MUSCLE_ORDER.indexOf(ex.primaryMuscles[0])

/**
 * Entwurf für ein Workout: je gewählter Muskelgruppe erst die beste Übung (Stammübung vor Grundübung vor
 * Isolation), dann reihum eine zweite, solange die Zeit reicht. Übungen, die schon gewählte Muskeln als
 * Hauptmuskel doppeln würden, kommen erst in der zweiten Runde.
 */
export function draftWorkout(all: Exercise[], opts: { location: Location; minutes: number; muscles: MuscleId[]; factor?: number }): TemplateExercise[] {
  const factor = opts.factor ?? 1
  const muscles = MUSCLE_ORDER.filter((m) => opts.muscles.includes(m))
  const rank = (ex: Exercise) => (ex.isStaple ? 0 : 2) + (ex.type === 'compound' ? 0 : 1)
  const candidates = (m: MuscleId) =>
    all.filter((ex) => ex.locations.includes(opts.location) && ex.primaryMuscles.includes(m)).sort((a, b) => Number(b.primaryMuscles[0] === m) - Number(a.primaryMuscles[0] === m) || rank(a) - rank(b) || a.name.localeCompare(b.name, 'de'))
  const picked: Exercise[] = []
  let minutes = 0
  for (let round = 0; round < 2; round++) {
    for (const m of muscles) {
      // in Runde 1 reicht es, wenn eine schon gewählte Übung den Muskel als Hauptmuskel trifft
      if (round === 0 && picked.some((ex) => ex.primaryMuscles.includes(m))) continue
      const next = candidates(m).find((ex) => !picked.includes(ex) && minutes + SETS * ex.minutesPerSet * factor <= opts.minutes)
      if (!next) continue
      picked.push(next)
      minutes += SETS * next.minutesPerSet * factor
    }
  }
  return picked.sort((a, b) => order(a) - order(b)).map((ex) => ({ exerciseId: ex.id, sets: SETS, repMin: ex.repMin, repMax: ex.repMax }))
}

export interface Check {
  id: string
  text: string
  /** Ein-Tap-Lösung: liefert die geänderte Übungsliste */
  fix?: { label: string; apply: () => TemplateExercise[] }
}

const ANTAGONISTS: [string, MuscleId[], string, MuscleId[]][] = [
  ['Brust', ['brust'], 'Rücken', ['ruecken_lat', 'ruecken_oben']],
  ['Bizeps', ['bizeps'], 'Trizeps', ['trizeps']],
  ['Quads', ['quads'], 'Hamstrings', ['hamstrings']],
]

function nextGroup(list: TemplateExercise[]): string {
  const used = new Set(list.map((te) => te.supersetGroup))
  return 'ABCDEFGHIJKLMNOP'.split('').find((c) => !used.has(c)) ?? 'Z'
}

/** Verbindet eine Übung mit der folgenden zum Supersatz oder löst sie aus ihrem Supersatz. */
export function toggleSuperset(list: TemplateExercise[], exerciseId: string): TemplateExercise[] {
  const i = list.findIndex((te) => te.exerciseId === exerciseId)
  if (i < 0) return list
  const next = list.map((te) => ({ ...te }))
  if (next[i].supersetGroup) {
    const group = next[i].supersetGroup
    delete next[i].supersetGroup
    // ein Supersatz mit nur einer Übung ist keiner
    const rest = next.filter((te) => te.supersetGroup === group)
    if (rest.length === 1) delete rest[0].supersetGroup
    return next
  }
  if (i === next.length - 1) return list
  const group = next[i + 1].supersetGroup ?? nextGroup(next)
  next[i].supersetGroup = group
  next[i + 1].supersetGroup = group
  return next
}

/** Verschiebt eine Übung um einen Platz. Verlässt sie dabei ihren Supersatz, wird sie herausgelöst. */
export function moveExercise(list: TemplateExercise[], exerciseId: string, dir: -1 | 1): TemplateExercise[] {
  const i = list.findIndex((te) => te.exerciseId === exerciseId)
  const j = i + dir
  if (i < 0 || j < 0 || j >= list.length) return list
  const next = list.map((te) => ({ ...te }))
  ;[next[i], next[j]] = [next[j], next[i]]
  // Supersätze müssen zusammenhängen: Gruppen, die jetzt zerrissen sind, auflösen
  for (const block of groupBySuperset(next)) {
    const group = block[0].supersetGroup
    if (group && (block.length === 1 || next.filter((te) => te.supersetGroup === group).length !== block.length)) {
      for (const te of next) if (te.supersetGroup === group) delete te.supersetGroup
    }
  }
  return next
}

/** Grundübungen vor Isolation, große vor kleinen Muskeln. Supersätze bleiben als Block zusammen. */
export function sortExercises(list: TemplateExercise[], byId: Map<string, Exercise>): TemplateExercise[] {
  const key = (te: TemplateExercise) => {
    const ex = byId.get(te.exerciseId)
    return ex ? order(ex) : 999
  }
  return groupBySuperset(list)
    .map((block, i) => ({ block, i, key: Math.min(...block.map(key)) }))
    .sort((a, b) => a.key - b.key || a.i - b.i)
    .flatMap((b) => b.block)
}

/**
 * Prüft ein Workout vor dem Speichern (SPEC.md 3.1b). Jede Meldung hat nach Möglichkeit eine Lösung mit einem Tipp.
 * `maxMinutes`: Länge der Termine, in die das Workout passen soll.
 */
export function checkTemplate(
  list: TemplateExercise[],
  location: Location,
  byId: Map<string, Exercise>,
  opts: { maxMinutes?: number; factor?: number } = {},
): Check[] {
  const checks: Check[] = []
  const all = [...byId.values()]
  const known = list.filter((te) => byId.has(te.exerciseId))
  const ex = (te: TemplateExercise) => byId.get(te.exerciseId)!
  const ids = known.map((te) => te.exerciseId)
  const add = (e: Exercise): TemplateExercise[] => [...list, { exerciseId: e.id, sets: SETS, repMin: e.repMin, repMax: e.repMax }]
  const bestFor = (muscles: MuscleId[], type?: Exercise['type']) =>
    all
      .filter((e) => e.locations.includes(location) && muscles.includes(e.primaryMuscles[0]) && !ids.includes(e.id) && (!type || e.type === type))
      .sort((a, b) => Number(b.isStaple) - Number(a.isStaple) || Number(b.type === 'compound') - Number(a.type === 'compound') || a.name.localeCompare(b.name, 'de'))[0]
  if (known.length === 0) return [{ id: 'leer', text: 'Noch keine Übung drin.' }]

  // 1. Dauer
  const minutes = Math.round(known.reduce((sum, te) => sum + te.sets * ex(te).minutesPerSet, 0) * (opts.factor ?? 1))
  if (opts.maxMinutes && minutes > opts.maxMinutes) {
    const drop = [...known].reverse().find((te) => ex(te).type === 'isolation' && !ex(te).isStaple) ?? [...known].reverse().find((te) => ex(te).type === 'isolation')
    checks.push({
      id: 'dauer',
      text: `Ca. ${minutes} Min., passt nicht in deine ${opts.maxMinutes}-Min.-Termine.`,
      fix: drop && known.length > 1 ? { label: `${ex(drop).name} streichen`, apply: () => list.filter((te) => te !== drop) } : undefined,
    })
  }

  // 2. Keine Grundübung
  if (!known.some((te) => ex(te).type === 'compound')) {
    const wanted = known.map((te) => ex(te).primaryMuscles[0])
    // am besten eine Grundübung für dieselben Muskeln, sonst eine, die sie zumindest mittrainiert
    const staple =
      bestFor(wanted, 'compound') ??
      all
        .filter((e) => e.type === 'compound' && e.locations.includes(location) && !ids.includes(e.id) && e.secondaryMuscles.some((m) => wanted.includes(m)))
        .sort((a, b) => Number(b.isStaple) - Number(a.isStaple) || a.name.localeCompare(b.name, 'de'))[0]
    checks.push({ id: 'grunduebung', text: 'Keine Grundübung drin.', fix: staple ? { label: `${staple.name} hinzufügen`, apply: () => add(staple) } : undefined })
  }

  // 3. Gegenspieler
  const trains = (muscles: MuscleId[]) => known.some((te) => ex(te).primaryMuscles.some((m) => muscles.includes(m)))
  for (const [nameA, a, nameB, b] of ANTAGONISTS) {
    for (const [has, name, missing, missingName] of [[a, nameA, b, nameB], [b, nameB, a, nameA]] as const) {
      if (!trains(has) || trains(missing)) continue
      const candidate = bestFor(missing)
      checks.push({
        id: `gegenspieler:${missingName}`,
        text: `${name} ohne ${missingName}: der Gegenspieler fehlt.`,
        fix: candidate ? { label: `${candidate.name} hinzufügen`, apply: () => add(candidate) } : undefined,
      })
    }
  }

  // 4. Sehr ähnliche Übungen: gleiche Hauptmuskeln und gleiches Equipment
  for (let i = 0; i < known.length; i++) {
    for (let j = i + 1; j < known.length; j++) {
      const a = ex(known[i])
      const b = ex(known[j])
      if (a.equipment !== b.equipment || a.primaryMuscles.length !== b.primaryMuscles.length || !a.primaryMuscles.every((m) => b.primaryMuscles.includes(m))) continue
      const other = similarExercises(b, all, location, ids).find((e) => e.equipment !== b.equipment)
      checks.push({
        id: `aehnlich:${b.id}`,
        text: `„${a.name}" und „${b.name}" sind sehr ähnlich.`,
        fix: other
          ? { label: `${b.name} gegen ${other.name} tauschen`, apply: () => list.map((te) => (te === known[j] ? { ...te, exerciseId: other.id, repMin: other.repMin, repMax: other.repMax, amrap: undefined } : te)) }
          : undefined,
      })
    }
  }

  // 5. Reihenfolge
  const sorted = sortExercises(list, byId)
  const firstIsolation = known.findIndex((te) => ex(te).type === 'isolation' && !te.supersetGroup)
  const lastCompound = known.map((te) => ex(te).type === 'compound' && !te.supersetGroup).lastIndexOf(true)
  if (firstIsolation >= 0 && lastCompound > firstIsolation) {
    checks.push({ id: 'reihenfolge', text: 'Grundübungen gehören vor die Isolationsübungen.', fix: { label: 'Sortieren', apply: () => sorted } })
  }

  // 6. Supersatz für Gegenspieler spart Zeit
  for (const [nameA, a, nameB, b] of ANTAGONISTS) {
    const free = (muscles: MuscleId[]) => known.find((te) => !te.supersetGroup && muscles.includes(ex(te).primaryMuscles[0]))
    const first = free(a)
    const second = free(b)
    if (!first || !second) continue
    checks.push({
      id: `supersatz:${nameA}`,
      text: `${nameA} und ${nameB} als Supersatz sparen Zeit.`,
      fix: {
        label: `${ex(first).name} + ${ex(second).name} verbinden`,
        apply: () => {
          const group = nextGroup(list)
          const rest = list.filter((te) => te !== second)
          const at = rest.indexOf(first)
          rest.splice(at, 1, { ...first, supersetGroup: group }, { ...second, supersetGroup: group })
          return rest
        },
      },
    })
  }
  return checks
}
