import type { MuscleId, VolumeTarget } from '../types.ts'

/** Vergleichswert für Muskeln ohne eigenes Wochenziel (vordere Schulter, Unterarme, Adduktoren, unterer Rücken). */
export const DEFAULT_REFERENCE_SETS = 6

/** Anlauffarben wie bei erhitztem Stahl: blau (wenig) über violett und orange bis strohgelb (Ziel erreicht). */
const STOPS: [number, [number, number, number]][] = [
  [0, [47, 140, 240]],
  [0.4, [140, 111, 224]],
  [0.8, [240, 137, 78]],
  [1, [246, 203, 133]],
]

/** Wochenziel des Muskels in Sätzen: das Ziel seiner Gruppe, sonst der Standardwert. */
export function referenceSets(muscle: MuscleId, targets: VolumeTarget[]): number {
  const target = targets.find((t) => t.muscles.includes(muscle))
  return target && target.targetMin > 0 ? target.targetMin : DEFAULT_REFERENCE_SETS
}

/** Farbe für den Anteil am Wochenziel (0 = nichts, 1 = Ziel erreicht). Ohne Belastung: keine Farbe. */
export function heatColor(ratio: number): string | undefined {
  if (!(ratio > 0)) return undefined
  const r = Math.min(1, ratio)
  let i = 1
  while (i < STOPS.length - 1 && r > STOPS[i][0]) i++
  const [a, ca] = STOPS[i - 1]
  const [b, cb] = STOPS[i]
  const t = (r - a) / (b - a)
  return `rgb(${ca.map((c, k) => Math.round(c + (cb[k] - c) * t)).join(', ')})`
}
