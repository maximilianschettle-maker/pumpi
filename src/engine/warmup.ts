import type { Exercise, Location, MuscleId, TemplateExercise, WarmupItem } from '../types.ts'

/**
 * Warm-up vor dem Workout: ein Vorschlag von 5 bis 10 Minuten, der zu den Muskeln des Workouts passt.
 * Aufbau: erst den Puls hoch, dann die Gelenke und Muskeln bewegen, die gleich arbeiten, zum Schluss
 * leichte Sätze der ersten Übung. Reine Funktion; Auswahl, Dauer und Texte sind Vorschlagswerte.
 */

export const WARMUP_MINUTES = [5, 7, 10] as const
export const DEFAULT_WARMUP_MINUTES = 7

type Area = 'schulter' | 'ruecken' | 'huefte' | 'beine' | 'rumpf'

const AREAS: Record<MuscleId, Area[]> = {
  brust: ['schulter'],
  schulter_vorne: ['schulter'],
  schulter_seite: ['schulter'],
  schulter_hinten: ['schulter', 'ruecken'],
  trizeps: ['schulter'],
  ruecken_lat: ['ruecken'],
  ruecken_oben: ['ruecken'],
  bizeps: ['ruecken'],
  unterarme: ['ruecken'],
  quads: ['beine', 'huefte'],
  waden: ['beine'],
  hamstrings: ['huefte'],
  glutes: ['huefte'],
  adduktoren: ['huefte'],
  hueftbeuger: ['huefte'],
  unterer_ruecken: ['rumpf', 'huefte'],
  core: ['rumpf'],
}

interface Move {
  id: string
  name: string
  dose: string
  hint: string
  seconds: number
  /** leer: Ganzkörper, passt zu jedem Workout ein wenig */
  areas: Area[]
  /** braucht im Home-Training dieses Equipment (IDs aus engine/gear.ts) */
  homeGear?: string
  /** nur im Gym sinnvoll */
  gymOnly?: boolean
}

const MOVES: Move[] = [
  { id: 'armkreisen', name: 'Armkreisen', dose: '10 vor, 10 zurück', hint: 'Große Kreise, erst langsam, dann zügiger.', seconds: 40, areas: ['schulter', 'ruecken'] },
  { id: 'scapula-liegestuetze', name: 'Schulterblatt-Liegestütze', dose: '10 Wdh', hint: 'Arme bleiben gestreckt, nur die Schulterblätter zusammen und auseinander schieben.', seconds: 40, areas: ['schulter'] },
  { id: 'wand-engel', name: 'Wand-Engel', dose: '10 Wdh', hint: 'Rücken und Arme an die Wand, Arme langsam hoch und runter schieben.', seconds: 45, areas: ['schulter', 'ruecken'] },
  { id: 'leichte-liegestuetze', name: 'Lockere Liegestütze', dose: '8 Wdh', hint: 'Bewusst leicht, bei Bedarf auf den Knien oder erhöht.', seconds: 40, areas: ['schulter'] },
  { id: 'handgelenke', name: 'Handgelenke kreisen', dose: '30 Sek.', hint: 'Im Vierfüßler das Gewicht sanft über die Hände nach vorn, hinten und zur Seite verlagern.', seconds: 30, areas: ['schulter'] },
  { id: 'bws-rotation', name: 'Brustwirbelsäule aufdrehen', dose: '6 je Seite', hint: 'Im Vierfüßler eine Hand an den Hinterkopf, Ellbogen zur Decke drehen und wieder zum anderen Arm.', seconds: 60, areas: ['ruecken', 'schulter'] },
  { id: 'katze-kuh', name: 'Katze und Kuh', dose: '8 Wdh', hint: 'Im Vierfüßler den Rücken abwechselnd rund machen und durchhängen lassen.', seconds: 40, areas: ['ruecken', 'rumpf'] },
  { id: 'band-pull-aparts', name: 'Band auseinanderziehen', dose: '15 Wdh', hint: 'Leichtes Band vor der Brust, Schulterblätter nach hinten unten ziehen.', seconds: 40, areas: ['ruecken', 'schulter'], homeGear: 'baender' },
  { id: 'scapula-haengen', name: 'Aktives Hängen', dose: '8 Wdh', hint: 'An der Stange hängen und nur die Schultern nach unten ziehen, Arme bleiben lang.', seconds: 40, areas: ['ruecken'], homeGear: 'stange' },
  { id: 'beinpendel', name: 'Beinpendel', dose: '10 je Seite', hint: 'Festhalten, das Bein locker vor und zurück schwingen, Oberkörper bleibt ruhig.', seconds: 45, areas: ['huefte'] },
  { id: 'ausfallschritt-rotation', name: 'Ausfallschritt mit Drehung', dose: '5 je Seite', hint: 'Tiefer Ausfallschritt, Hand neben den vorderen Fuß, den anderen Arm zur Decke aufdrehen.', seconds: 60, areas: ['huefte', 'ruecken'] },
  { id: 'tiefe-hocke', name: 'Tiefe Hocke', dose: '40 Sek.', hint: 'So tief wie möglich hinsetzen, Fersen am Boden, die Knie mit den Ellbogen sanft nach außen drücken.', seconds: 40, areas: ['huefte', 'beine'] },
  { id: 'kniebeugen-leicht', name: 'Kniebeugen ohne Gewicht', dose: '12 Wdh', hint: 'Ruhig und kontrolliert, mit jeder Wiederholung etwas tiefer.', seconds: 45, areas: ['beine', 'huefte'] },
  { id: 'glute-bridge', name: 'Beckenheben', dose: '12 Wdh', hint: 'Auf dem Rücken, Füße aufgestellt, Hüfte heben und oben kurz den Po anspannen.', seconds: 45, areas: ['huefte'] },
  { id: 'hueftbeuge', name: 'Hüftbeuge ohne Gewicht', dose: '10 Wdh', hint: 'Hände an den Hinterkopf, mit geradem Rücken nach vorn neigen, Po schiebt nach hinten.', seconds: 40, areas: ['huefte', 'rumpf'] },
  { id: 'seitliche-ausfallschritte', name: 'Seitliche Ausfallschritte', dose: '6 je Seite', hint: 'Weit zur Seite treten und tief setzen, das andere Bein bleibt gestreckt.', seconds: 45, areas: ['huefte', 'beine'] },
  { id: 'wadenheben-leicht', name: 'Lockeres Wadenheben', dose: '15 Wdh', hint: 'Hoch auf die Zehenspitzen und langsam absenken, Fußgelenke durchbewegen.', seconds: 35, areas: ['beine'] },
  { id: 'dead-bug', name: 'Dead Bug', dose: '6 je Seite', hint: 'Auf dem Rücken, Arm und gegenüberliegendes Bein langsam strecken, unterer Rücken bleibt am Boden.', seconds: 45, areas: ['rumpf'] },
  { id: 'raupe', name: 'Raupe', dose: '5 Wdh', hint: 'Aus dem Stand mit den Händen in die Liegestützposition laufen und wieder zurück.', seconds: 50, areas: [] },
]

const PULSE: Record<Location, { id: string; name: string; hint: string }[]> = {
  gym: [
    { id: 'puls-rudern', name: 'Rudergerät, locker', hint: 'So, dass du dich noch unterhalten könntest. Am Ende leicht warm sein.' },
    { id: 'puls-crosstrainer', name: 'Crosstrainer, locker', hint: 'Arme mitnehmen. So, dass du dich noch unterhalten könntest.' },
    { id: 'puls-rad', name: 'Fahrrad oder zügig gehen', hint: 'Locker anfangen, in der letzten halben Minute etwas schneller.' },
  ],
  home: [
    { id: 'puls-hampelmann', name: 'Hampelmänner', hint: 'Locker und gleichmäßig. Wer leise sein muss: Schritte zur Seite statt Sprünge.' },
    { id: 'puls-laufen', name: 'Auf der Stelle laufen', hint: 'Knie nach und nach höher, Arme schwingen mit.' },
    { id: 'puls-seil', name: 'Seilspringen, auch ohne Seil', hint: 'Kleine, lockere Sprünge auf den Fußballen.' },
  ],
}

function doseText(seconds: number): string {
  if (seconds < 60) return `${seconds} Sek.`
  return seconds % 60 === 0 ? `${seconds / 60} Min.` : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} Min.`
}

/** fester Zufallswert 0–1 je Bewegung und Variante: „Anderer Vorschlag" mischt, bleibt aber wiederholbar */
function noise(id: string, variant: number): number {
  let h = 2166136261
  for (const c of `${id}#${variant}`) {
    h ^= c.charCodeAt(0)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) / 2 ** 32
}

export interface WarmupInput {
  list: TemplateExercise[]
  exercises: Map<string, Exercise>
  location: Location
  /** Equipment zu Hause; fehlt: noch nie gefragt, dann nur Bewegungen ohne Equipment */
  homeGear?: readonly string[]
  /** gewünschte Dauer in Minuten (5 bis 10) */
  minutes: number
  /** 0 = der beste Vorschlag, höhere Zahlen mischen die Auswahl */
  variant?: number
}

export function suggestWarmup({ list, exercises, location, homeGear, minutes, variant = 0 }: WarmupInput): WarmupItem[] {
  const planned = list.flatMap((te) => {
    const ex = exercises.get(te.exerciseId)
    return ex ? [{ te, ex }] : []
  })
  if (planned.length === 0) return []

  // Wie stark arbeitet welcher Bereich? Hauptmuskeln zählen ganz, Nebenmuskeln halb.
  const weight: Record<Area, number> = { schulter: 0, ruecken: 0, huefte: 0, beine: 0, rumpf: 0 }
  for (const { te, ex } of planned) {
    for (const m of ex.primaryMuscles) for (const a of AREAS[m]) weight[a] += te.sets
    for (const m of ex.secondaryMuscles) for (const a of AREAS[m]) weight[a] += te.sets * 0.5
  }
  const total = Object.values(weight).reduce((a, b) => a + b, 0) || 1
  for (const a of Object.keys(weight) as Area[]) weight[a] /= total

  const short = minutes <= 5
  const pulseSeconds = short ? 90 : minutes >= 10 ? 180 : 120
  const pulseChoice = PULSE[location][variant % PULSE[location].length]
  const pulse: WarmupItem = { ...pulseChoice, kind: 'puls', seconds: pulseSeconds, dose: doseText(pulseSeconds) }

  // Leichte Sätze der ersten Übung: mit Gewicht ein bis zwei Aufwärmsätze, sonst ein lockerer Satz.
  const first = planned[0]
  const weighted = ['barbell', 'dumbbell', 'machine', 'cable'].includes(first.ex.equipment)
  const rampSets = weighted && !short ? 2 : 1
  const ramp: WarmupItem = {
    id: `ramp-${first.ex.id}`,
    kind: 'ramp',
    name: `Einstieg: ${first.ex.name}`,
    exerciseId: first.ex.id,
    rampSets,
    seconds: rampSets * 60,
    dose: rampSets === 1 ? '1 leichter Satz' : '2 leichte Sätze',
    hint: weighted
      ? rampSets === 1
        ? 'Etwa halbes Gewicht, 8 saubere Wiederholungen. Weit weg von anstrengend.'
        : 'Erst etwa halbes Gewicht für 8, dann drei Viertel für 4 Wiederholungen. Weit weg von anstrengend.'
      : first.ex.unit === 'seconds'
        ? 'Eine leichtere Stufe oder kürzer halten, nur um die Position zu finden.'
        : 'Halb so viele Wiederholungen wie geplant oder eine leichtere Variante.',
  }

  const usable = MOVES.filter((m) => {
    if (m.gymOnly && location !== 'gym') return false
    if (m.homeGear && location === 'home' && !homeGear?.includes(m.homeGear)) return false
    return true
  })
  let remaining = minutes * 60 - pulse.seconds - ramp.seconds
  const picked: Move[] = []
  while (remaining >= 30) {
    let best: Move | undefined
    let bestScore = 0
    for (const m of usable) {
      if (picked.includes(m) || m.seconds > remaining + 15) continue
      // gezielte Bewegungen gehen bei Gleichstand vor
      const base = m.areas.length ? m.areas.reduce((sum, a) => sum + weight[a], 0) * (1 + 0.2 / m.areas.length) : 0.12
      const score = base * (variant === 0 ? 1 : 0.6 + 0.8 * noise(m.id, variant))
      if (score > bestScore + 1e-9) {
        best = m
        bestScore = score
      }
    }
    // nur Bewegungen, die zum Workout gehören: lieber kürzer als beliebig auffüllen
    if (!best || bestScore < 0.08) break
    picked.push(best)
    remaining -= best.seconds
    for (const a of best.areas) weight[a] *= 0.6
  }
  // gibt es zu wenig Passendes (sehr einseitiges Workout), läuft der lockere Teil am Anfang länger
  if (remaining >= 30) {
    pulse.seconds += Math.floor(remaining / 30) * 30
    pulse.dose = doseText(pulse.seconds)
  }

  const mobil: WarmupItem[] = picked.map((m) => ({ id: m.id, kind: 'mobil', name: m.name, dose: m.dose, hint: m.hint, seconds: m.seconds }))
  return [pulse, ...mobil, ramp]
}

export function warmupSeconds(items: Pick<WarmupItem, 'seconds'>[]): number {
  return items.reduce((sum, i) => sum + i.seconds, 0)
}

export function warmupMinutes(items: Pick<WarmupItem, 'seconds'>[]): number {
  return Math.round(warmupSeconds(items) / 60)
}

/**
 * Gewichte für die Aufwärmsätze, wenn das Arbeitsgewicht vom letzten Mal bekannt ist:
 * etwa die Hälfte, bei zwei Sätzen danach drei Viertel, gerundet auf die Schritte der Übung.
 */
export function rampWeights(topKg: number, step: number, sets: number): number[] {
  if (topKg <= 0) return []
  const round = (kg: number) => Math.max(step, Math.round(kg / step) * step)
  return (sets >= 2 ? [0.5, 0.75] : [0.5]).map((f) => round(topKg * f))
}
