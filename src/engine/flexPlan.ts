import type { Exercise, FlexLocks, FlexMeasure, FlexPhase, MuscleId, Session, SetLog, Settings, TemplateExercise, WorkoutTemplate } from '../types.ts'
import { FLEX_PHASES } from '../types.ts'
import { FLEX_GEAR, flexNeeds, flexSeconds, flexSetSeconds } from './flex.ts'
import { goalState, weakerSide, type FlexGoal } from './flexGoals.ts'
import { FLEX_RECOVERY_LOAD } from './recovery.ts'
import { muteState } from './mute.ts'
import { HOUR_MS, dayKey } from './time.ts'

const DAY_MS = 24 * HOUR_MS

/** Bewegungsmuster, die sich als Ganzes sperren lassen. Die Zuordnung folgt den Kennungen und Methoden der Übungen. */
export const FLEX_PATTERNS: { id: string; label: string; hint: string; test: (ex: Exercise) => boolean }[] = [
  { id: 'handstuetz', label: 'Stützen auf den Händen', hint: 'bei Beschwerden in Handgelenk oder Ellbogen', test: (e) => /handstand|stuetz|press|wall-walk|l-sit|v-sit|plank|pike-stand|-lean|liegestuetz|handgelenk-heber/.test(e.id) },
  { id: 'kopfueber', label: 'Kopfüber', hint: 'bei Schwindel, Blutdruck- oder Augenproblemen', test: (e) => /handstand|wall-walk|press-negativ|box-press|press-fussheben|pike-stand/.test(e.id) },
  { id: 'rueckbeuge', label: 'Rückbeugen', hint: 'bei Beschwerden im unteren Rücken', test: (e) => /kobra|rueckenstrecker|arabesque|penche|port-de-bras|bauchlage/.test(e.id) },
  { id: 'spagat', label: 'Tiefe Spagat- und Grätschdehnung', hint: 'bei Zerrungen an Oberschenkel-Rückseite oder Leiste', test: (e) => /spagat|pancake|frosch|graetsche/.test(e.id) },
  { id: 'kicks', label: 'Schwungvolle Kicks', hint: 'bei Zerrungen oder Hüftbeschwerden', test: (e) => /battement|beinpendel/.test(e.id) },
  { id: 'balance', label: 'Balance auf einem Bein', hint: 'bei instabilem Knöchel oder Knie', test: (e) => (e.flex?.methods.includes('balance') ?? false) || /einbeinig|passe-balance|einbeinstand/.test(e.id) },
  { id: 'fuss', label: 'Fuß strecken und Relevé', hint: 'bei Beschwerden an Achillessehne, Sprunggelenk oder Fußrücken', test: (e) => /fussruecken|theraband-point|releve/.test(e.id) },
]

export const NO_LOCKS: FlexLocks = { exercises: [], patterns: [] }

/**
 * Flexibility-Zubehör, das im Profil unter „Equipment zu Hause" steht: Zubehör → Profil-Equipment (eines davon reicht).
 * Man gibt es nur dort an; das übrige Zubehör (Wand, Blöcke, Pole-Stange …) kennt nur die Seite „Sperren und Zubehör".
 */
export const FLEX_GEAR_FROM_PROFILE: Record<string, string[]> = { klimmzug: ['stange'], band: ['baender'], griffe: ['griffe', 'parallettes'] }

/**
 * Die Sperren, wie die Flexibility-Workouts sie sehen: die eigenen, dazu als fehlend, was laut Profil zu Hause nicht da ist.
 * Für Zubehör aus dem Profil gilt nur das Profil. Ohne Angabe im Profil (noch nie gefragt) bleiben die Sperren, wie sie sind.
 */
export function flexLocksOf(settings: Pick<Settings, 'flexLocks' | 'homeGear' | 'exerciseMutes'> | undefined, now: Date = new Date()): FlexLocks {
  // abgewählte Übungen wirken wie gesperrte: Die App nimmt sie aus Workouts und Generator, von Hand bleiben sie wählbar
  const muted = Object.keys(settings?.exerciseMutes ?? {}).filter((id) => muteState(id, settings?.exerciseMutes, now))
  const stored = settings?.flexLocks ?? NO_LOCKS
  const locks: FlexLocks = muted.length > 0 ? { ...stored, muted } : stored
  const gear = settings?.homeGear
  if (!gear) return locks
  const own = (locks.noGear ?? []).filter((g) => !(g in FLEX_GEAR_FROM_PROFILE))
  const missing = Object.entries(FLEX_GEAR_FROM_PROFILE).filter(([, ids]) => !ids.some((id) => gear.includes(id))).map(([g]) => g)
  return own.length + missing.length === 0 && !locks.noGear?.length ? locks : { ...locks, noGear: [...own, ...missing] }
}

/** Warum eine Übung nicht geht: einzeln gesperrt, gesperrtes Bewegungsmuster oder fehlendes Zubehör. `undefined`, wenn sie frei ist. */
export function lockReason(ex: Exercise, locks: FlexLocks | undefined): string | undefined {
  if (!locks) return undefined
  if (locks.exercises.includes(ex.id)) return 'einzeln gesperrt'
  if (locks.muted?.includes(ex.id)) return 'abgewählt'
  const pattern = FLEX_PATTERNS.find((p) => locks.patterns.includes(p.id) && p.test(ex))
  if (pattern) return `gesperrt: ${pattern.label}`
  // fehlt aus einer Gruppe alles, geht die Übung nicht
  const missing = locks.noGear?.length ? flexNeeds(ex).find((group) => group.every((g) => locks.noGear!.includes(g))) : undefined
  return missing ? `braucht: ${FLEX_GEAR.find((g) => g.id === missing[0])?.label ?? missing[0]}` : undefined
}

const passiveOnly = (ex: Exercise) => (ex.flex?.methods ?? []).every((m) => m === 'passiv' || m === 'statisch')

/**
 * Ersatz für eine gesperrte Übung: frei, noch nicht im Workout, dieselbe Körperregion, dieselbe Art (passiv oder aktiv),
 * mindestens eine gemeinsame Methode und nicht schwerer. Bevorzugt wird, was der Übung am ähnlichsten ist.
 */
export function flexAlternative(ex: Exercise, pool: Exercise[], locks: FlexLocks | undefined, used: ReadonlySet<string>): Exercise | undefined {
  if (!ex.flex) return undefined
  const methods = new Set(ex.flex.methods)
  let best: { ex: Exercise; score: number } | undefined
  for (const c of pool) {
    if (!c.flex || c.id === ex.id || used.has(c.id) || lockReason(c, locks)) continue
    if (c.flex.region !== ex.flex.region || passiveOnly(c) !== passiveOnly(ex) || c.flex.level > ex.flex.level || c.unit !== ex.unit) continue
    const shared = c.flex.methods.filter((m) => methods.has(m)).length
    if (shared === 0) continue
    const overlap = [...c.flex.stretched, ...c.primaryMuscles].filter((m) => ex.flex!.stretched.includes(m) || ex.primaryMuscles.includes(m)).length
    // Favoriten gewinnen bei gleicher Ähnlichkeit
    const score = overlap * 10 + shared * 3 + c.flex.level + (c.isStaple ? 2 : 0)
    if (!best || score > best.score) best = { ex: c, score }
  }
  return best?.ex
}

export interface LockChange {
  from: string
  /** Ersatz; fehlt: die Übung entfällt */
  to?: string
  reason: string
}

/** Nimmt gesperrte Übungen aus einem Workout: mit Ersatz, wo es einen gibt, sonst ersatzlos. */
export function applyLocks<T extends TemplateExercise>(list: T[], exerciseById: Map<string, Exercise>, locks: FlexLocks | undefined): { list: T[]; changes: LockChange[] } {
  if (!locks || (locks.exercises.length === 0 && locks.patterns.length === 0 && !locks.noGear?.length && !locks.muted?.length)) return { list, changes: [] }
  const pool = [...exerciseById.values()]
  const used = new Set(list.map((te) => te.exerciseId))
  const out: T[] = []
  const changes: LockChange[] = []
  for (const te of list) {
    const ex = exerciseById.get(te.exerciseId)
    const reason = ex ? lockReason(ex, locks) : undefined
    if (!ex || !reason) {
      out.push(te)
      continue
    }
    const alt = flexAlternative(ex, pool, locks, used)
    if (alt) {
      used.add(alt.id)
      out.push({ ...te, exerciseId: alt.id, repMin: alt.repMin, repMax: alt.repMax })
    }
    changes.push({ from: ex.id, to: alt?.id, reason })
  }
  return { list: out, changes }
}

/** Anteil der Zeit je Phase in einem zusammengestellten Workout. */
const PHASE_SHARE: Record<FlexPhase, number> = { warmup: 0.12, mobilisation: 0.05, aktivierung: 0.08, aktiv: 0.17, kraft: 0.25, passiv: 0.22, skill: 0.06, cooldown: 0.05 }
const GROW: FlexPhase[] = ['kraft', 'aktiv', 'passiv']
const MAX_SETS = 4

export interface GenerateInput {
  minutes: number
  /** Schwerpunkte; leer: allgemeines Workout aus allen mitgelieferten */
  goals: FlexGoal[]
  /** die mitgelieferten Flexibility-Workouts: aus ihnen stammen Übungen, Phasen und Satzzahlen */
  templates: WorkoutTemplate[]
  exercises: Map<string, Exercise>
  locks?: FlexLocks
  /** höchste Technik-Stufe (1–5), die zur Erfahrung passt */
  maxLevel?: number
  /** Muskeln, die gerade nicht erholt sind: fordernde Übungen dafür bleiben draußen */
  blocked?: ReadonlySet<MuscleId>
}

export interface Generated {
  exercises: TemplateExercise[]
  /** was weggelassen wurde und warum, für die Anzeige */
  notes: string[]
}

/**
 * Stellt ein Flexibility-Workout zusammen: Übungen aus den Workouts der Schwerpunkte, in der festen Reihenfolge der Phasen,
 * auf die gewünschte Zeit gebracht. Übungen, die in mehreren passenden Workouts stehen, kommen zuerst. Gesperrtes, zu
 * Schweres und fordernde Übungen für nicht erholte Muskeln bleiben draußen. Dehn-Minuten werden nicht in Sätze umgerechnet.
 */
export function generateFlex(input: GenerateInput): Generated {
  const { exercises } = input
  const wanted = new Set(input.goals.flatMap((g) => g.workouts))
  const sources = input.templates.filter((t) => (wanted.size > 0 ? wanted.has(t.id) : true))
  const weight = (t: WorkoutTemplate) => Math.max(1, input.goals.filter((g) => g.workouts.includes(t.id)).length)

  const pool = new Map<string, { te: TemplateExercise; score: number }>()
  const skipped = { locked: 0, hard: 0, tired: new Set<MuscleId>() }
  const seen = new Set<string>()
  for (const t of sources) {
    for (const te of t.exercises) {
      const ex = exercises.get(te.exerciseId)
      if (!ex?.flex || !te.phase) continue
      const first = !seen.has(ex.id)
      seen.add(ex.id)
      if (lockReason(ex, input.locks)) {
        if (first) skipped.locked++
        continue
      }
      if (input.maxLevel !== undefined && ex.flex.level > input.maxLevel) {
        if (first) skipped.hard++
        continue
      }
      const tired = ex.flex.load >= FLEX_RECOVERY_LOAD ? ex.primaryMuscles.filter((m) => input.blocked?.has(m)) : []
      if (tired.length > 0) {
        for (const m of tired) skipped.tired.add(m)
        continue
      }
      const have = pool.get(ex.id)
      if (have) have.score += weight(t)
      // Favoriten kommen in ihrer Phase zuerst dran
      else pool.set(ex.id, { te: { ...te }, score: weight(t) + (ex.isStaple ? 1 : 0) })
    }
  }

  const total = input.minutes * 60
  const list: TemplateExercise[] = []
  let carry = 0
  for (const phase of FLEX_PHASES) {
    const budget = total * PHASE_SHARE[phase] + carry
    const candidates = [...pool.values()].filter((c) => c.te.phase === phase).sort((a, b) => b.score - a.score)
    let spent = 0
    for (const c of candidates) {
      const ex = exercises.get(c.te.exerciseId)!
      const one = flexSetSeconds(c.te, ex)
      // so viele Sätze wie in der Vorlage, solange sie ins Budget der Phase passen; mindestens einer, wenn noch Platz ist
      let sets = c.te.sets
      while (sets > 1 && spent + sets * one > budget * 1.1) sets--
      if (spent + sets * one > budget * 1.1 && spent > 0) continue
      if (spent + sets * one > budget * 1.6) continue
      list.push({ ...c.te, sets })
      spent += sets * one
    }
    carry = Math.max(0, budget - spent)
  }

  // noch zu kurz: Sätze in den Phasen nachlegen, in denen der Trainingsreiz entsteht
  for (let round = 0; round < MAX_SETS && flexSeconds(list, exercises) < total * 0.92; round++) {
    for (const te of list) {
      if (!te.phase || !GROW.includes(te.phase) || te.sets >= MAX_SETS) continue
      const ex = exercises.get(te.exerciseId)!
      if (flexSeconds(list, exercises) + flexSetSeconds(te, ex) > total * 1.05) continue
      te.sets++
    }
  }

  const notes: string[] = []
  if (skipped.locked > 0) notes.push(`${skipped.locked === 1 ? '1 Übung bleibt' : `${skipped.locked} Übungen bleiben`} wegen Sperren oder fehlendem Zubehör draußen.`)
  if (skipped.hard > 0) notes.push(`${skipped.hard === 1 ? '1 Übung liegt' : `${skipped.hard} Übungen liegen`} über deiner Einstufung und ${skipped.hard === 1 ? 'bleibt' : 'bleiben'} draußen.`)
  if (skipped.tired.size > 0) notes.push('Fordernde Übungen für noch nicht erholte Muskeln bleiben draußen.')
  return { exercises: list, notes }
}

/** Fordernde Übungen eines Workouts (Belastung ab 3), deren Hauptmuskeln in `blocked` stehen: Namen der betroffenen Muskeln. */
export function tiredMuscles(list: Pick<TemplateExercise, 'exerciseId'>[], exerciseById: Map<string, Exercise>, blocked: ReadonlySet<MuscleId>): MuscleId[] {
  const out = new Set<MuscleId>()
  for (const te of list) {
    const ex = exerciseById.get(te.exerciseId)
    if (!ex?.flex || ex.flex.load < FLEX_RECOVERY_LOAD) continue
    for (const m of ex.primaryMuscles) if (blocked.has(m)) out.add(m)
  }
  return [...out]
}

/**
 * Vorschlag für heute: aus den Workouts der Schwerpunkte das, was am längsten nicht dran war und keine noch nicht
 * erholten Muskeln fordert. Sind alle betroffen, gibt es keinen Vorschlag (dann passt leichtes Stretching).
 */
export function suggestFlexWorkout(
  candidates: WorkoutTemplate[],
  sessions: Pick<Session, 'templateId' | 'startedAt' | 'status'>[],
  exerciseById: Map<string, Exercise>,
  blocked: ReadonlySet<MuscleId>,
): WorkoutTemplate | undefined {
  const last = new Map<string, string>()
  for (const s of sessions) {
    if (!s.templateId || s.status === 'running') continue
    if ((last.get(s.templateId) ?? '') < s.startedAt) last.set(s.templateId, s.startedAt)
  }
  return candidates
    .filter((t) => tiredMuscles(t.exercises, exerciseById, blocked).length === 0)
    .sort((a, b) => (last.get(a.id) ?? '').localeCompare(last.get(b.id) ?? ''))[0]
}

export interface FlexInsight {
  id: string
  text: string
  /** Ziel, zu dem der Hinweis gehört */
  goalId?: string
}

const REMEASURE_DAYS = 28
const STALL_COUNT = 3

/**
 * Hinweise aus den eigenen Daten (Phase 5): nachmessen, wenn der letzte Wert alt ist; Seitenunterschied; Stillstand über
 * drei Messungen; zu starkes Dehnen (passive Sätze, die als „stark" eingetragen wurden).
 */
export function flexInsights(goals: FlexGoal[], measures: FlexMeasure[], logs: Pick<SetLog, 'exerciseId' | 'feel' | 'loggedAt'>[], exerciseById: Map<string, Exercise>, now: Date): FlexInsight[] {
  const out: FlexInsight[] = []
  for (const g of goals) {
    const own = measures.filter((m) => m.goalId === g.id)
    const state = goalState(g, measures)
    if (own.length === 0) {
      out.push({ id: `start-${g.id}`, goalId: g.id, text: `${g.name}: Miss einmal nach, damit du einen Startwert hast.` })
      continue
    }
    const newest = own.reduce((a, b) => (a.at > b.at ? a : b))
    const days = Math.floor((now.getTime() - new Date(newest.at).getTime()) / DAY_MS)
    if (days >= REMEASURE_DAYS) out.push({ id: `alt-${g.id}`, goalId: g.id, text: `${g.name}: Der letzte Messwert ist ${days} Tage alt. Miss wieder nach.` })
    const weaker = weakerSide(g, state)
    if (weaker) {
      const [a, b] = state.current
      const gap = Math.abs(a.value - b.value)
      const stepSize = Math.abs(g.steps[0].value - g.steps[1].value)
      if (gap >= stepSize / 2) out.push({ id: `seite-${g.id}`, goalId: g.id, text: `${g.name}: ${weaker} ist deutlich schwächer. Gib dieser Seite je Übung einen Satz mehr und fang mit ihr an.` })
    }
    // Stillstand: die letzten drei Werte derselben Seite und Art zeigen keine Verbesserung
    const series = own.filter((m) => m.side === newest.side && (m.mode ?? 'passiv') === (newest.mode ?? 'passiv')).sort((x, y) => x.at.localeCompare(y.at))
    if (series.length >= STALL_COUNT) {
      const tail = series.slice(-STALL_COUNT)
      const better = (x: number, y: number) => (g.measure.better === 'weniger' ? y < x : y > x)
      if (!tail.slice(1).some((m) => better(tail[0].value, m.value)) && state.level < g.steps.length) {
        out.push({ id: `stillstand-${g.id}`, goalId: g.id, text: `${g.name}: Seit drei Messungen keine Verbesserung. Mehr aktive Arbeit am Bewegungsende hilft oft mehr als längeres Dehnen; auch eine leichtere Woche kann den Knoten lösen.` })
      }
    }
  }
  const since = new Date(now.getTime() - 14 * DAY_MS).toISOString()
  const passive = logs.filter((l) => l.loggedAt >= since && l.feel !== undefined && passiveOnly(exerciseById.get(l.exerciseId) ?? ({ flex: { methods: ['aktiv'] } } as unknown as Exercise)))
  const strong = passive.filter((l) => l.feel === 3).length
  if (passive.length >= 4 && strong / passive.length >= 0.5) {
    out.push({ id: 'zu-stark', text: 'Du trägst beim passiven Dehnen oft „stark" ein. Leichter bis mittlerer Zug reicht: Mehr Zug bringt nicht mehr Beweglichkeit, aber mehr Risiko.' })
  }
  return out
}

/**
 * Workouts, aus denen die App für Flexibility-Tage wählt: die der eigenen Ziele; ohne Ziele alle mitgelieferten und
 * eigenen, deren Technik zur Erfahrung passt. Gesperrtes und fehlendes Zubehör regelt die Vorschau des Workouts.
 */
export function flexCandidates(templates: WorkoutTemplate[], goals: FlexGoal[], exerciseById: Map<string, Exercise>, maxLevel?: number): WorkoutTemplate[] {
  const wanted = new Set(goals.flatMap((g) => g.workouts))
  const focus = templates.filter((t) => wanted.has(t.id))
  if (focus.length > 0) return focus
  return templates.filter((t) => maxLevel === undefined || Math.max(0, ...t.exercises.map((te) => exerciseById.get(te.exerciseId)?.flex?.level ?? 0)) <= maxLevel)
}

/**
 * Belegt die offenen Flexibility-Termine der Woche mit Workouts: reihum, was am längsten nicht dran war, und in einen
 * Termin nur, was in seine Zeit passt (mit zehn Minuten Luft; passt nichts, das kürzeste). So kommt jedes Workout der
 * Schwerpunkte dran, bevor sich eines wiederholt.
 *
 * Mit `today` weicht der heutige Termin aus, wenn das Workout an der Reihe noch nicht erholte Muskeln fordert: Dann kommt
 * das nächste in der Schlange, das passt und sie schont. Fordern alle müde Muskeln, bleibt es bei der Reihenfolge.
 * Spätere Termine bleiben unberührt, bis dahin sind die Muskeln erholt. Start und Woche lesen beide dieses Ergebnis.
 */
export function planFlexWeek(
  slots: { id: string; start: Date; maxMinutes: number }[],
  candidates: WorkoutTemplate[],
  sessions: Pick<Session, 'templateId' | 'startedAt' | 'status'>[],
  exerciseById: Map<string, Exercise>,
  today?: { now: Date; blocked: ReadonlySet<MuscleId> },
): Map<string, WorkoutTemplate> {
  const out = new Map<string, WorkoutTemplate>()
  if (candidates.length === 0) return out
  const last = new Map<string, string>()
  for (const s of sessions) {
    if (!s.templateId || s.status === 'running') continue
    if ((last.get(s.templateId) ?? '') < s.startedAt) last.set(s.templateId, s.startedAt)
  }
  const minutes = (t: WorkoutTemplate) => flexSeconds(t.exercises, exerciseById) / 60
  // Reihenfolge: nie gemacht zuerst, dann das am längsten zurückliegende
  const queue = [...candidates].sort((a, b) => (last.get(a.id) ?? '').localeCompare(last.get(b.id) ?? ''))
  for (const slot of [...slots].sort((a, b) => a.start.getTime() - b.start.getTime())) {
    const inTime = (t: WorkoutTemplate) => minutes(t) <= slot.maxMinutes + 10
    const rested = today && dayKey(slot.start) === dayKey(today.now) ? queue.find((t) => inTime(t) && tiredMuscles(t.exercises, exerciseById, today.blocked).length === 0) : undefined
    const fits = rested ?? queue.find(inTime) ?? [...queue].sort((a, b) => minutes(a) - minutes(b))[0]
    out.set(slot.id, fits)
    // ans Ende der Schlange: erst wieder dran, wenn alle anderen durch sind
    queue.splice(queue.indexOf(fits), 1)
    queue.push(fits)
  }
  return out
}
