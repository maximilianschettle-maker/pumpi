import type { MuscleId, Session } from '../types.ts'

export const STRETCH_REGIONS = ['huefte', 'beine', 'ruecken', 'schultern', 'arme'] as const
export type StretchRegion = (typeof STRETCH_REGIONS)[number]
export const REGION_LABEL: Record<StretchRegion, string> = {
  huefte: 'Hüfte',
  beine: 'Beine',
  ruecken: 'Rücken',
  schultern: 'Schultern und Brust',
  arme: 'Arme und Handgelenke',
}

export interface StretchPosition {
  id: string
  name: string
  region: StretchRegion
  /** welche Muskeln gedehnt werden: dient der Auswahl nach einem Workout */
  muscles: MuscleId[]
  /** Haltezeit je Seite in Sekunden */
  seconds: number
  /** wird links und rechts gehalten */
  sides: boolean
  hint: string
}

export interface StretchRoutine {
  id: string
  name: string
  summary: string
  positions: string[]
}

export interface StretchStep {
  positionId: string
  name: string
  hint: string
  side?: 'links' | 'rechts'
  seconds: number
}

/** Freies Dehnen ohne feste Position: `frei` oder `frei:<Region>`. */
export const FREE_ID = 'frei'
export function freePositionId(region?: StretchRegion): string {
  return region ? `${FREE_ID}:${region}` : FREE_ID
}
function freeRegion(positionId: string): StretchRegion | undefined {
  const r = positionId.startsWith(`${FREE_ID}:`) ? positionId.slice(FREE_ID.length + 1) : ''
  return (STRETCH_REGIONS as readonly string[]).includes(r) ? (r as StretchRegion) : undefined
}
export function isFreePosition(positionId: string): boolean {
  return positionId === FREE_ID || positionId.startsWith(`${FREE_ID}:`)
}
/** Anzeigename einer gespeicherten Position, auch für freies Dehnen. */
export function positionLabel(positionId: string, byId: Map<string, StretchPosition>): string {
  if (isFreePosition(positionId)) {
    const region = freeRegion(positionId)
    return region ? `Frei: ${REGION_LABEL[region]}` : 'Freies Dehnen'
  }
  return byId.get(positionId)?.name ?? positionId
}

/** Zeit zum Umsetzen zwischen zwei Positionen oder Seiten. */
export const SWITCH_SECONDS = 5

/** Die Positionen einer Routine als Schritte, beidseitige Positionen erst links, dann rechts. */
export function expandRoutine(positionIds: string[], byId: Map<string, StretchPosition>): StretchStep[] {
  const steps: StretchStep[] = []
  for (const id of positionIds) {
    const p = byId.get(id)
    if (!p) continue
    const base = { positionId: p.id, name: p.name, hint: p.hint, seconds: p.seconds }
    if (p.sides) steps.push({ ...base, side: 'links' }, { ...base, side: 'rechts' })
    else steps.push(base)
  }
  return steps
}

/** Dauer einer Routine samt Umsetzen, in Sekunden. */
export function routineSeconds(steps: StretchStep[]): number {
  return steps.reduce((sum, s) => sum + s.seconds + SWITCH_SECONDS, 0)
}

/** Kürzeste Haltezeit, auf die eine Position beim Anpassen der Dauer schrumpfen darf. */
export const MIN_HOLD_SECONDS = 10

/**
 * Passt die Haltezeiten an eine gewünschte Gesamtdauer an (samt Umsetzen). Die Verhältnisse zwischen
 * den Positionen bleiben, gerundet wird auf 5 Sekunden; linke und rechte Seite bleiben gleich lang.
 */
export function scaleSteps(steps: StretchStep[], targetSeconds: number): StretchStep[] {
  const hold = steps.reduce((sum, s) => sum + s.seconds, 0)
  if (hold <= 0) return steps
  const factor = Math.max(0, targetSeconds - steps.length * SWITCH_SECONDS) / hold
  return steps.map((s) => ({ ...s, seconds: Math.max(MIN_HOLD_SECONDS, Math.round((s.seconds * factor) / 5) * 5) }))
}

function positionSeconds(p: StretchPosition): number {
  return (p.sides ? 2 : 1) * (p.seconds + SWITCH_SECONDS)
}

/**
 * Positionen passend zu einem Workout: `muscles` ist nach Wichtigkeit sortiert (meiste Sätze zuerst).
 * Je Muskel höchstens eine Position, bis `maxSeconds` gefüllt sind. Eine Position, die mehrere der
 * trainierten Muskeln dehnt, wird bevorzugt.
 */
export function matchingRoutine(muscles: MuscleId[], positions: StretchPosition[], maxSeconds: number): string[] {
  const chosen: StretchPosition[] = []
  const covered = new Set<MuscleId>()
  let total = 0
  for (const muscle of muscles) {
    if (covered.has(muscle)) continue
    const candidates = positions
      .filter((p) => p.muscles.includes(muscle) && !chosen.includes(p) && total + positionSeconds(p) <= maxSeconds)
      .map((p) => ({ p, hits: p.muscles.filter((m) => muscles.includes(m) && !covered.has(m)).length }))
      // mehr Treffer zuerst, dann die gezieltere Position (dehnt weniger Untrainiertes mit), dann die kürzere
      .sort((a, b) => b.hits - a.hits || a.p.muscles.length - a.hits - (b.p.muscles.length - b.hits) || positionSeconds(a.p) - positionSeconds(b.p))
    const best = candidates[0]?.p
    if (!best) continue
    chosen.push(best)
    total += positionSeconds(best)
    for (const m of best.muscles) covered.add(m)
  }
  return chosen.map((p) => p.id)
}

export interface StretchSummary {
  /** gehaltene Sekunden im Zeitraum */
  seconds: number
  byRegion: Record<StretchRegion, number>
  sessions: number
}

/** Gehaltene Zeit im Zeitraum, gesamt und je Region. */
export function stretchSummary(
  sessions: Pick<Session, 'startedAt' | 'stretch' | 'status'>[],
  byId: Map<string, { region: StretchRegion }>,
  from: Date,
  to: Date,
): StretchSummary {
  const byRegion = Object.fromEntries(STRETCH_REGIONS.map((r) => [r, 0])) as Record<StretchRegion, number>
  let seconds = 0
  let count = 0
  const a = from.toISOString()
  const b = to.toISOString()
  for (const s of sessions) {
    if (!s.stretch || s.status === 'running' || s.startedAt < a || s.startedAt > b) continue
    count++
    for (const h of s.stretch) {
      seconds += h.seconds
      const region = byId.get(h.positionId)?.region ?? freeRegion(h.positionId)
      if (region) byRegion[region] += h.seconds
    }
  }
  return { seconds, byRegion, sessions: count }
}

/** Sekunden als Minuten-Text: unter einer Minute „unter 1", sonst gerundet. */
export function heldSeconds(stretch: { seconds: number }[]): number {
  return stretch.reduce((sum, h) => sum + h.seconds, 0)
}

export function minutesText(seconds: number): string {
  if (seconds <= 0) return '0'
  return seconds < 60 ? 'unter 1' : String(Math.round(seconds / 60))
}
