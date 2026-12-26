import type { Exercise, FlexMethod, FlexPhase, Session, SetLog, TemplateExercise, WorkoutTemplate } from '../types.ts'

export const METHOD_LABEL: Record<FlexMethod, string> = {
  passiv: 'Passiv dehnen',
  aktiv: 'Aktive Beweglichkeit',
  dynamisch: 'Dynamisch',
  statisch: 'Statisch halten',
  pnf: 'PNF',
  endrange: 'Kraft am Bewegungsende',
  exzentrisch: 'Exzentrisch',
  loaded: 'Dehnen unter Last',
  kompression: 'Kompression',
  gelenk: 'Gelenke mobilisieren',
  isometrisch: 'Isometrisch',
  stabilitaet: 'Stabilität',
  balance: 'Balance',
}

export const PHASE_LABEL: Record<FlexPhase, string> = {
  warmup: 'Warm-up',
  mobilisation: 'Gelenke mobilisieren',
  aktivierung: 'Aktivieren',
  aktiv: 'Aktive Beweglichkeit',
  kraft: 'Kraft im großen Bewegungsradius',
  passiv: 'Gezielt dehnen',
  skill: 'Skill-Training',
  cooldown: 'Cooldown',
}

/** Pause nach einem Satz, wenn die Übung nichts anderes vorgibt. */
export const DEFAULT_FLEX_REST = 15
/** Zeit zum Umsetzen: zwischen zwei Seiten und vor jedem Satz. */
export const FLEX_SWITCH_SECONDS = 5
const DEFAULT_REP_SECONDS = 3

/** Ein Workout aus dem Stretching-Modul, das mit Sätzen im Trainingsplayer läuft. */
export function isFlexSession(s: Pick<Session, 'sport' | 'plannedExercises'>): boolean {
  return s.sport === 'stretching' && s.plannedExercises.length > 0
}

export function flexRest(ex: Pick<Exercise, 'flex'>): number {
  return ex.flex?.rest ?? DEFAULT_FLEX_REST
}

/** Arbeitszeit eines Satzes ohne Umsetzen und Pause: Haltezeit bzw. Wiederholungen, bei beidseitigen Übungen für beide Seiten. */
export function flexWorkSeconds(amount: number, ex: Pick<Exercise, 'unit' | 'flex'>): number {
  const perSide = ex.unit === 'seconds' ? amount : amount * (ex.flex?.repSeconds ?? DEFAULT_REP_SECONDS)
  return perSide * (ex.flex?.sides ? 2 : 1)
}

/** Dauer eines Satzes samt Umsetzen und Pause, gerechnet mit der unteren Vorgabe (damit startet die App). */
export function flexSetSeconds(te: Pick<TemplateExercise, 'repMin'>, ex: Pick<Exercise, 'unit' | 'flex'>): number {
  const sides = ex.flex?.sides ? 2 : 1
  return flexWorkSeconds(te.repMin, ex) + sides * FLEX_SWITCH_SECONDS + flexRest(ex)
}

/** Dauer einer Liste von Übungen in Sekunden, aus Sätzen, Vorgaben, Seitenwechseln und Pausen. */
export function flexSeconds(list: Pick<TemplateExercise, 'exerciseId' | 'sets' | 'repMin'>[], exerciseById: Map<string, Exercise>): number {
  let total = 0
  for (const te of list) {
    const ex = exerciseById.get(te.exerciseId)
    if (ex) total += te.sets * flexSetSeconds(te, ex)
  }
  return total
}

export function flexMinutes(template: Pick<WorkoutTemplate, 'exercises'>, exerciseById: Map<string, Exercise>): number {
  return Math.round(flexSeconds(template.exercises, exerciseById) / 60)
}

/** Aufeinanderfolgende Übungen derselben Phase als Gruppe; Übungen ohne Phase bilden eine Gruppe ohne Titel. */
export function groupByPhase<T extends { phase?: FlexPhase }>(list: T[]): { phase?: FlexPhase; items: T[] }[] {
  const groups: { phase?: FlexPhase; items: T[] }[] = []
  for (const item of list) {
    const last = groups[groups.length - 1]
    if (last && last.phase === item.phase) last.items.push(item)
    else groups.push({ phase: item.phase, items: [item] })
  }
  return groups
}

/** Vorgabe einer Übung als Text, z. B. „2×45 Sek. je Seite". */
export function flexDose(te: Pick<TemplateExercise, 'sets' | 'repMin' | 'repMax'>, ex: Pick<Exercise, 'unit' | 'flex'>): string {
  const range = te.repMin === te.repMax ? `${te.repMin}` : `${te.repMin}–${te.repMax}`
  return `${te.sets}×${range}${ex.unit === 'seconds' ? ' Sek.' : ''}${ex.flex?.sides ? ' je Seite' : ''}`
}

/**
 * Geübte Zeit je Übung aus den geloggten Sätzen, für das Minuten-Ziel der Woche: Haltezeiten voll,
 * Wiederholungen mit ihrer geschätzten Dauer. Bei Übungen nach Wiederholungen ist das eine Schätzung.
 */
export function flexHeld(logs: Pick<SetLog, 'exerciseId' | 'reps'>[], exerciseById: Map<string, Exercise>): { positionId: string; seconds: number }[] {
  const held = new Map<string, number>()
  for (const l of logs) {
    const ex = exerciseById.get(l.exerciseId)
    if (!ex?.flex) continue
    held.set(ex.id, (held.get(ex.id) ?? 0) + flexWorkSeconds(l.reps, ex))
  }
  return [...held].map(([positionId, seconds]) => ({ positionId, seconds }))
}
