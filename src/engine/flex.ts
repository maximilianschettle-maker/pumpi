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

export type FlexLength = 'kurz' | 'normal' | 'lang'

export const FEEL_LABEL: Record<1 | 2 | 3, string> = { 1: 'leicht', 2: 'mittel', 3: 'stark' }

/** Phasen, in denen die lange Fassung einen Satz dazulegt: dort entsteht der Trainingsreiz. */
const GROW_PHASES: FlexPhase[] = ['aktiv', 'kraft', 'passiv', 'skill']
const MAX_FLEX_SETS = 4

/**
 * Ein Flexibility-Workout für diese eine Einheit anpassen: Übungen weglassen und die Länge wählen.
 * - kurz: jede Übung mit mehreren Sätzen gibt einen Satz ab (keine fällt ganz weg)
 * - lang: Übungen der aktiven Phasen, der Kraft, des gezielten Dehnens und des Skills bekommen einen Satz dazu (höchstens 4)
 * Die Vorlage selbst bleibt unberührt.
 */
export function adjustFlex<T extends Pick<TemplateExercise, 'exerciseId' | 'sets' | 'phase'>>(list: T[], length: FlexLength, omitted: ReadonlySet<string> = new Set()): T[] {
  return list
    .filter((te) => !omitted.has(te.exerciseId))
    .map((te) => {
      if (length === 'kurz' && te.sets > 1) return { ...te, sets: te.sets - 1 }
      if (length === 'lang' && te.phase && GROW_PHASES.includes(te.phase) && te.sets < MAX_FLEX_SETS) return { ...te, sets: te.sets + 1 }
      return te
    })
}

/** Zubehör für Flexibility-Übungen. Erkannt wird es am Ablauf-Text der Übung (`flexNeeds`), solange `flex.needs` fehlt. */
export const FLEX_GEAR: { id: string; label: string; test: RegExp }[] = [
  { id: 'wand', label: 'Freie Wand', test: /\bWand\b/ },
  { id: 'stuhl', label: 'Stuhllehne oder Stange', test: /Stuhllehne|Stange\b|Lehne/ },
  { id: 'bloecke', label: 'Blöcke oder zwei Stühle', test: /Bl[öo]ck/ },
  { id: 'band', label: 'Theraband', test: /Theraband|\bBand\b/ },
  { id: 'erhoehung', label: 'Box, Stufe oder Erhöhung', test: /\bBox\b|Stufe|Erhöhung|erhöht/ },
  { id: 'griffe', label: 'Griffe oder Parallettes', test: /Parallettes/ },
  { id: 'pole', label: 'Pole-Stange', test: /\bPole\b/ },
  { id: 'klimmzug', label: 'Klimmzugstange', test: /Klimmzugstange/ },
  { id: 'glatt', label: 'Glatter Boden mit Tuch oder Socken', test: /Tuch|Socke/ },
]

/**
 * Zubehör, das die Übung braucht, als Gruppen: aus jeder Gruppe muss eines da sein. Nennt ein Satz des Ablaufs
 * mehrere Dinge mit „oder" („an einer Wand oder Stuhllehne"), bilden sie eine Gruppe; sonst steht jedes für sich.
 */
export function flexNeeds(ex: Pick<Exercise, 'name' | 'flex'>): string[][] {
  if (!ex.flex) return []
  if (ex.flex.needs) return ex.flex.needs.map((g) => [g])
  const groups = new Map<string, string[]>()
  for (const sentence of [ex.name, ...ex.flex.how.flatMap((step) => step.split(/(?<=[.:;])\s+/))]) {
    const found = FLEX_GEAR.filter((g) => g.test.test(sentence)).map((g) => g.id)
    for (const group of found.length > 1 && /\boder\b/.test(sentence) ? [found] : found.map((g) => [g])) groups.set(group.join('|'), group)
  }
  // eine Gruppe mit Auswahl macht die Einzelnennung desselben Zubehörs nicht strenger
  const all = [...groups.values()]
  return all.filter((g) => g.length > 1 || !all.some((o) => o.length > 1 && o.includes(g[0])))
}

/** Braucht die Übung dieses Zubehör (allein oder als eine von mehreren Möglichkeiten)? */
export const usesGear = (ex: Pick<Exercise, 'name' | 'flex'>, gear: string): boolean => flexNeeds(ex).some((g) => g.includes(gear))

/** Bringt Übungen in die feste Reihenfolge der Phasen; innerhalb einer Phase bleibt die Reihenfolge. Übungen ohne Phase stehen am Ende. */
export function sortByPhase<T extends { phase?: FlexPhase }>(list: T[]): T[] {
  const pos = (te: T) => (te.phase ? FLEX_PHASE_ORDER.indexOf(te.phase) : FLEX_PHASE_ORDER.length)
  return list.map((te, i) => ({ te, i })).sort((a, b) => pos(a.te) - pos(b.te) || a.i - b.i).map((x) => x.te)
}

const FLEX_PHASE_ORDER: FlexPhase[] = ['warmup', 'mobilisation', 'aktivierung', 'aktiv', 'kraft', 'passiv', 'skill', 'cooldown']

/** Phase, in die eine Übung üblicherweise gehört: passives Dehnen ans Ende, Dynamisches an den Anfang, Forderndes in die Kraft. */
export function defaultPhase(ex: Pick<Exercise, 'flex' | 'primaryMuscles'>): FlexPhase {
  const m = ex.flex?.methods ?? []
  if (m.every((x) => x === 'passiv' || x === 'statisch')) return 'passiv'
  if (m.includes('pnf')) return 'passiv'
  if ((ex.flex?.load ?? 1) >= 3) return 'kraft'
  if (m.includes('dynamisch') && ex.primaryMuscles.length === 0) return 'warmup'
  if (m.includes('gelenk')) return 'mobilisation'
  return m.includes('aktiv') || m.includes('endrange') ? 'aktiv' : 'aktivierung'
}

/**
 * Flexibility-Übungen, bei denen Zusatzgewicht sinnvoll ist: Beinheben (Fußgewichte) und Bewegungen, die man mit einer
 * Hantel oder Scheibe belädt, etwa Good Mornings, Kreuzheben, Cossack Squat und Kniebeugen. Im Training steht dort ein
 * Feld „Zusatz kg“, das bei 0 beginnt; wer nichts einträgt, trainiert wie bisher ohne Gewicht.
 */
const TAKES_WEIGHT = /beinheben|leg.raises|knee.raises|good.morning|kreuzheben|cossack|pancake-gewicht|flex-pole-kniebeugen|flex-pole-ausfallschritte/i

export function flexTakesWeight(ex: Pick<Exercise, 'id' | 'name' | 'flex'>): boolean {
  return !!ex.flex && TAKES_WEIGHT.test(`${ex.id} ${ex.name}`)
}

/** Schrittweite für das Zusatzgewicht bei Flexibility-Übungen: Fußgewichte und kleine Scheiben gibt es in halben Kilo. */
export const FLEX_WEIGHT_STEP = 0.5
